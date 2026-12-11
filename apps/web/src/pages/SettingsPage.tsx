import { memo, useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowSquareOut,
  Camera,
  Copy,
  DiscordLogo,
  PaperPlaneTilt
} from "@phosphor-icons/react"
import {
  DEFAULT_REMINDER_PREFERENCES,
  PUBLIC_HANDLE_RE,
  RESERVED_PUBLIC_HANDLES,
  type FavoriteSession,
  type ReminderPreferences,
  type TradingStyle
} from "@phark/shared"
import { api, ApiError } from "../lib/api"
import { useApp } from "../lib/context"
import {
  BlurFade,
  MagicCard,
  MagicPageHeader,
  ShimmerButton,
  ShineBorder
} from "../components/magic/MagicPrimitives"
import {
  Badge,
  Button,
  ConfirmDialog,
  Field,
  Input
} from "../components/ui/Primitives"
import { useToast } from "../components/ui/Toast"
import {
  isSoundEnabled,
  subscribeSoundEnabled
} from "../lib/soundEffects"
import { PasskeyManagerCard } from "../components/settings/PasskeyManagerCard"
import { SmartRemindersCard } from "../components/settings/SmartRemindersCard"
import { TraderIdentityCard } from "../components/settings/TraderIdentityCard"
import { WorkspacePreferencesCard } from "../components/settings/WorkspacePreferencesCard"

const TgCodeCountdown = memo(function TgCodeCountdown({ expiresAt }: { expiresAt: string }) {
  const computeRemaining = () => {
    const targetMs = new Date(expiresAt).getTime()
    if (!Number.isFinite(targetMs)) return 0
    return Math.max(0, Math.floor((targetMs - Date.now()) / 1000))
  }
  const [secondsLeft, setSecondsLeft] = useState(computeRemaining)

  useEffect(() => {
    const initial = computeRemaining()
    setSecondsLeft(initial)
    if (initial <= 0) return
    const timer = window.setInterval(() => {
      const rem = computeRemaining()
      setSecondsLeft(rem)
      if (rem <= 0) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [expiresAt])

  return (
    <span className="font-mono-num text-xs text-[var(--ink-muted)]">
      {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
    </span>
  )
})

export function SettingsPage() {
  const { me, t, theme, setTheme, locale, setLocale, refreshMe } = useApp()
  const isId = locale === "id"
  const { notify } = useToast()
  const queryClient = useQueryClient()
  const avatarInputRef = useRef<HTMLInputElement | null>(null)
  const [displayName, setDisplayName] = useState(me?.user.name ?? "")
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [publicHandle, setPublicHandle] = useState("")
  const [publicProfileOptIn, setPublicProfileOptIn] = useState(false)
  const [tradingStyle, setTradingStyle] = useState<TradingStyle | "">("")
  const [primarySymbolsRaw, setPrimarySymbolsRaw] = useState("")
  const [favoriteSession, setFavoriteSession] = useState<FavoriteSession | "">("")
  const [timezone, setTimezone] = useState("Asia/Jakarta")
  const [reminderPrefs, setReminderPrefs] = useState<ReminderPreferences>(
    DEFAULT_REMINDER_PREFERENCES
  )
  const [identityDirty, setIdentityDirty] = useState(false)
  const [remindersDirty, setRemindersDirty] = useState(false)
  const [tgCode, setTgCode] = useState<{ code: string; expiresAt: string; botUsername: string } | null>(
    null
  )
  const [copied, setCopied] = useState(false)
  const [confirmUnlink, setConfirmUnlink] = useState(false)
  const [discordConnecting, setDiscordConnecting] = useState(false)
  const [soundEnabled, setSoundEnabledState] = useState(() => isSoundEnabled())
  const copyTimerRef = useRef<number | null>(null)
  const isMountedRef = useRef(true)

  useEffect(() => subscribeSoundEnabled(setSoundEnabledState), [])

  const profileQuery = useQuery({
    queryKey: ["gamification", "profile", "me"],
    queryFn: () => api.gamification.profile("me"),
    staleTime: 30_000
  })

  useEffect(() => {
    if (!profileQuery.data) return
    const p = profileQuery.data.profile
    if (!identityDirty) {
      setPublicHandle(p.publicHandle ?? "")
      setPublicProfileOptIn(p.publicProfileOptIn)
      setTradingStyle(p.tradingStyle ?? "")
      setPrimarySymbolsRaw(p.primarySymbols.join(", "))
      setFavoriteSession(p.favoriteSession ?? "")
      setTimezone(p.timezone || "Asia/Jakarta")
    }
    if (!remindersDirty && p.reminderPreferences) {
      setReminderPrefs(p.reminderPreferences)
    }
  }, [identityDirty, remindersDirty, profileQuery.data])

  const trimmedHandle = publicHandle.trim().replace(/^@/, "").toLowerCase()
  const handleError = useMemo(() => {
    if (!trimmedHandle) return null
    if (!PUBLIC_HANDLE_RE.test(trimmedHandle)) {
      return isId
        ? "Gunakan 3–24 karakter: huruf kecil, angka, _ atau -."
        : "Use 3–24 characters: lowercase letters, numbers, _ or -."
    }
    if (RESERVED_PUBLIC_HANDLES.has(trimmedHandle)) {
      return isId ? "Handle ini tidak tersedia." : "This handle is reserved."
    }
    return null
  }, [trimmedHandle, isId])

  const timezoneOptions = useMemo(() => {
    const base = [
      { value: "Asia/Jakarta", label: "Asia/Jakarta (WIB · UTC+7)" },
      { value: "Asia/Makassar", label: "Asia/Makassar (WITA · UTC+8)" },
      { value: "Asia/Singapore", label: "Asia/Singapore (SGT · UTC+8)" },
      { value: "America/New_York", label: "America/New_York (ET)" },
      { value: "Europe/London", label: "Europe/London (GMT/BST)" },
      { value: "UTC", label: "UTC" }
    ]
    if (timezone && !base.some((opt) => opt.value === timezone)) {
      return [{ value: timezone, label: timezone }, ...base]
    }
    return base
  }, [timezone])

  const saveIdentity = useMutation({
    mutationFn: () =>
      api.gamification.updatePreferences({
        publicHandle: trimmedHandle || null,
        publicProfileOptIn,
        tradingStyle: tradingStyle || null,
        primarySymbols: primarySymbolsRaw
          .split(",")
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean),
        favoriteSession: favoriteSession || null,
        timezone: timezone.trim() || "Asia/Jakarta"
      }),
    onSuccess: () => {
      setIdentityDirty(false)
      void queryClient.invalidateQueries({ queryKey: ["gamification"] })
      notify(
        isId ? "Identitas trader & profil publik disimpan." : "Trader identity & public profile saved.",
        "success"
      )
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : t.common.errorGeneric
      notify(msg, "error")
    }
  })

  const saveReminders = useMutation({
    mutationFn: (next: ReminderPreferences) => api.notifications.updatePreferences(next),
    onSuccess: () => {
      setRemindersDirty(false)
      void queryClient.invalidateQueries({ queryKey: ["notifications"] })
      void queryClient.invalidateQueries({ queryKey: ["gamification", "profile", "me"] })
      notify(isId ? "Preferensi pengingat diperbarui." : "Reminder preferences saved.", "success")
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : t.common.errorGeneric
      notify(msg, "error")
    }
  })

  const handleAvatarUpload = async (file: File | undefined) => {
    if (!file) return
    const allowed = ["image/png", "image/jpeg", "image/webp", "image/gif"]
    if (!allowed.includes(file.type)) {
      notify(
        isId ? "Format gambar harus PNG, JPG, WebP, atau GIF." : "Avatar must be PNG, JPG, WebP, or GIF.",
        "error"
      )
      if (avatarInputRef.current) avatarInputRef.current.value = ""
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      notify(isId ? "Ukuran avatar maksimal 8 MB." : "Avatar file must be 8 MB or smaller.", "error")
      if (avatarInputRef.current) avatarInputRef.current.value = ""
      return
    }
    setUploadingAvatar(true)
    try {
      await api.media.uploadAvatar(file)
      await Promise.all([
        refreshMe(),
        queryClient.invalidateQueries({ queryKey: ["gamification"] })
      ])
      notify(isId ? "Foto profil diperbarui." : "Avatar updated.", "success")
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : isId ? "Gagal unggah avatar." : "Failed to upload avatar."
      notify(msg, "error")
    } finally {
      setUploadingAvatar(false)
      if (avatarInputRef.current) avatarInputRef.current.value = ""
    }
  }

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (me?.user.name) setDisplayName(me.user.name)
  }, [me?.user.name])

  const saveName = useMutation({
    mutationFn: () => api.me.updatePreferences({ name: displayName.trim() }),
    onSuccess: async () => {
      await refreshMe()
      notify(isId ? "Nama profil diperbarui." : "Profile name updated.", "success")
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const genCode = useMutation({
    mutationFn: () => api.me.generateTelegramCode(),
    onSuccess: (data) => {
      setTgCode(data)
      notify(
        isId
          ? "Kode verifikasi Telegram berlaku 10 menit."
          : "Telegram verification code generated (valid 10 min).",
        "info"
      )
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const unlinkTg = useMutation({
    mutationFn: () => api.me.unlinkTelegram(),
    onSuccess: async () => {
      setTgCode(null)
      setConfirmUnlink(false)
      await refreshMe()
      notify(isId ? "Tautan Telegram dilepas." : "Telegram unlinked.", "info")
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const copyCommand = async () => {
    if (!tgCode) return
    try {
      await navigator.clipboard.writeText(`/verify ${tgCode.code}`)
      if (!isMountedRef.current) return
      setCopied(true)
      notify(isId ? "Perintah /verify disalin." : "Verification command copied.", "success")
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800)
    } catch {
      if (!isMountedRef.current) return
      notify(isId ? "Gagal menyalin perintah." : "Failed to copy command.", "error")
    }
  }

  const handleNameSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!displayName.trim() || saveName.isPending) return
    saveName.mutate()
  }

  const { totalDcRoles, totalTgChats } = useMemo(() => {
    const roles = me?.roles ?? []
    return {
      totalDcRoles: roles.reduce((sum, r) => sum + r.discordRoleIds.length, 0),
      totalTgChats: roles.reduce((sum, r) => sum + r.telegramChatIds.length, 0)
    }
  }, [me?.roles])

  const publicProfileUrl =
    profileQuery.data?.profile.publicProfileOptIn &&
    (profileQuery.data.profile.publicHandle || me?.user.id)
      ? `/p/${encodeURIComponent(profileQuery.data.profile.publicHandle || me?.user.id || "")}`
      : null

  return (
    <BlurFade className="mx-auto max-w-3xl space-y-6">
      <MagicPageHeader
        eyebrow="ΦARK · ACCOUNT & SYNC"
        title={t.settings.title}
        description={
          isId
            ? "Identitas member, keamanan Passkey, koneksi Discord & Telegram, dan preferensi ruang kerja."
            : "Member identity, Passkey security, Discord & Telegram sync, and workspace preferences."
        }
      />

      <ShineBorder tone="phi">
        <div className="p-6">
          <h2 className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
            {t.settings.activeMembership}
          </h2>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {(me?.roles ?? []).map((r) => (
              <Badge key={r.id} tone={r.badgeTone}>
                {r.name}
              </Badge>
            ))}
          </div>
          <p className="mt-2.5 font-mono-num text-xs text-[var(--ink-muted)]">
            {isId
              ? `Akses Terpetakan: ${totalDcRoles} Role Discord · ${totalTgChats} Grup Telegram`
              : `Mapped Access: ${totalDcRoles} Discord Role(s) · ${totalTgChats} Telegram Group(s)`}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-[var(--border-subtle)] pt-5">
            <div className="relative">
              {me?.user.image ? (
                <img
                  src={me.user.image}
                  alt={me.user.name}
                  className="h-14 w-14 rounded-xl border border-[var(--border-strong)] object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-lg font-semibold text-[var(--accent-phi)]">
                  {(me?.user.name ?? "Φ").slice(0, 1).toUpperCase()}
                </div>
              )}
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[var(--ink-primary)]">
                {isId ? "Foto Profil / Avatar" : "Profile Avatar"}
              </p>
              <p className="text-[11px] text-[var(--ink-muted)]">
                {isId ? "Otomatis dipotong persegi 512×512 WebP (maks 8 MB)." : "Auto square-cropped 512×512 WebP (max 8 MB)."}
              </p>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => handleAvatarUpload(e.target.files?.[0])}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={uploadingAvatar}
                onClick={() => avatarInputRef.current?.click()}
                className="gap-1.5"
              >
                <Camera size={14} aria-hidden="true" />
                <span>
                  {uploadingAvatar
                    ? isId
                      ? "Mengunggah..."
                      : "Uploading..."
                    : isId
                      ? "Unggah Avatar"
                      : "Upload Avatar"}
                </span>
              </Button>
            </div>
          </div>

          <form
            onSubmit={handleNameSubmit}
            className="mt-5 flex flex-wrap items-end gap-3 border-t border-[var(--border-subtle)] pt-5"
          >
            <div className="min-w-[220px] flex-1">
              <Field label={t.auth.fullName} htmlFor="settings-name">
                <Input
                  id="settings-name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />
              </Field>
            </div>
            <ShimmerButton
              type="submit"
              disabled={saveName.isPending || !displayName.trim() || displayName.trim() === me?.user.name}
            >
              {saveName.isPending ? t.common.loading : t.common.save}
            </ShimmerButton>
          </form>
        </div>
      </ShineBorder>

      <PasskeyManagerCard
        isId={isId}
        loadingLabel={t.common.loading}
        cancelLabel={t.common.cancel}
      />

      <TraderIdentityCard
        isId={isId}
        publicProfileUrl={publicProfileUrl}
        publicProfileOptIn={publicProfileOptIn}
        publicHandle={publicHandle}
        handleError={handleError}
        tradingStyle={tradingStyle}
        primarySymbolsRaw={primarySymbolsRaw}
        favoriteSession={favoriteSession}
        timezone={timezone}
        timezoneOptions={timezoneOptions}
        saving={saveIdentity.isPending}
        loadingLabel={t.common.loading}
        onChangePublicProfileOptIn={(val) => {
          setIdentityDirty(true)
          setPublicProfileOptIn(val)
        }}
        onChangePublicHandle={(val) => {
          setIdentityDirty(true)
          setPublicHandle(val)
        }}
        onChangeTradingStyle={(val) => {
          setIdentityDirty(true)
          setTradingStyle(val)
        }}
        onChangePrimarySymbolsRaw={(val) => {
          setIdentityDirty(true)
          setPrimarySymbolsRaw(val)
        }}
        onChangeFavoriteSession={(val) => {
          setIdentityDirty(true)
          setFavoriteSession(val)
        }}
        onChangeTimezone={(val) => {
          setIdentityDirty(true)
          setTimezone(val)
        }}
        onSubmit={() => saveIdentity.mutate()}
      />

      <SmartRemindersCard
        isId={isId}
        reminderPrefs={reminderPrefs}
        onChange={(updater) => {
          setRemindersDirty(true)
          setReminderPrefs(updater)
        }}
        onSave={() => saveReminders.mutate(reminderPrefs)}
        saving={saveReminders.isPending}
        loadingLabel={t.common.loading}
      />

      <MagicCard className="space-y-5 p-6">
        <h2 className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
          {t.settings.integrations}
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
              <DiscordLogo size={20} aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold text-[var(--ink-primary)]">
                {t.settings.discordLabel}
              </p>
              <p className="font-mono-num text-xs text-[var(--ink-muted)]">
                {me?.user.discordUserId
                  ? `${me.user.discordUsername ?? me.user.discordUserId}`
                  : t.settings.notConnected}
              </p>
            </div>
          </div>
          {me?.user.discordUserId ? (
            <Badge tone="profit">{t.settings.connected}</Badge>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              disabled={discordConnecting}
              onClick={() => {
                setDiscordConnecting(true)
                api.auth
                  .signInDiscord()
                  .catch(() =>
                    notify(
                      isId
                        ? "Discord OAuth belum dikonfigurasi di server."
                        : "Discord OAuth is not configured on this server yet.",
                      "error"
                    )
                  )
                  .finally(() => {
                    if (isMountedRef.current) setDiscordConnecting(false)
                  })
              }}
            >
              {discordConnecting ? t.common.loading : t.landing.continueDiscord}
            </Button>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
                <PaperPlaneTilt size={20} aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-[var(--ink-primary)]">
                  {t.settings.telegramLabel}
                </p>
                <p className="font-mono-num text-xs text-[var(--ink-muted)]">
                  {me?.user.telegramUserId
                    ? `@${me.user.telegramUsername ?? me.user.telegramUserId}`
                    : t.settings.notConnected}
                </p>
              </div>
            </div>

            {me?.user.telegramUserId ? (
              <div className="flex items-center gap-2">
                <Badge tone="profit">{t.settings.connected}</Badge>
                <Button variant="ghost" size="sm" onClick={() => setConfirmUnlink(true)}>
                  Unlink
                </Button>
              </div>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                disabled={genCode.isPending}
                onClick={() => genCode.mutate()}
              >
                {t.settings.generateCode}
              </Button>
            )}
          </div>

          {tgCode ? (
            <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[var(--ink-secondary)]">
                  {t.settings.verifyInstruction} (<strong>@{tgCode.botUsername}</strong>)
                </p>
                <TgCodeCountdown expiresAt={tgCode.expiresAt} />
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
                <code className="font-mono-num text-sm font-semibold text-[var(--ink-primary)]">
                  /verify {tgCode.code}
                </code>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={copyCommand}>
                    <Copy size={14} aria-hidden="true" />
                    <span>{copied ? "Copied" : "Copy"}</span>
                  </Button>
                  <Button asChild variant="primary" size="sm">
                    <a
                      href={`https://t.me/${tgCode.botUsername}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <ArrowSquareOut size={14} aria-hidden="true" />
                      <span>Open Bot</span>
                    </a>
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </MagicCard>

      <WorkspacePreferencesCard
        isId={isId}
        title={t.settings.preferences}
        languageLabel={t.settings.language}
        themeLabel={t.settings.theme}
        locale={locale}
        onChangeLocale={setLocale}
        theme={theme}
        onChangeTheme={setTheme}
        soundEnabled={soundEnabled}
      />

      <ConfirmDialog
        open={confirmUnlink}
        title={isId ? "Putuskan tautan Telegram?" : "Unlink Telegram account?"}
        description={
          isId
            ? "Bot tidak akan lagi mengirim pengingat sesi live atau pembaruan akses grup ke Telegram sampai kamu menautkannya kembali."
            : "The bot will stop sending live session reminders and group invites until you verify again."
        }
        confirmLabel="Unlink"
        cancelLabel={t.common.cancel}
        loading={unlinkTg.isPending}
        onConfirm={() => unlinkTg.mutate()}
        onCancel={() => setConfirmUnlink(false)}
      />
    </BlurFade>
  )
}
