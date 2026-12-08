import { memo, useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowSquareOut,
  Bell,
  Camera,
  Compass,
  Copy,
  DiscordLogo,
  PaperPlaneTilt,
  SpeakerHigh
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
  Input,
  SegmentedTabs,
  Select,
  Switch
} from "../components/ui/Primitives"
import { useToast } from "../components/ui/Toast"
import {
  isSoundEnabled,
  playSound,
  setSoundEnabled,
  subscribeSoundEnabled
} from "../lib/soundEffects"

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
      queryClient.invalidateQueries({ queryKey: ["gamification"] })
      notify(isId ? "Identitas trader & profil publik disimpan." : "Trader identity & public profile saved.", "success")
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
      queryClient.invalidateQueries({ queryKey: ["notifications"] })
      queryClient.invalidateQueries({ queryKey: ["gamification", "profile", "me"] })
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
      notify(locale === "id" ? "Nama profil diperbarui." : "Profile name updated.", "success")
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const genCode = useMutation({
    mutationFn: () => api.me.generateTelegramCode(),
    onSuccess: (data) => {
      setTgCode(data)
      notify(
        locale === "id"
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
      notify(locale === "id" ? "Tautan Telegram dilepas." : "Telegram unlinked.", "info")
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const copyCommand = async () => {
    if (!tgCode) return
    try {
      await navigator.clipboard.writeText(`/verify ${tgCode.code}`)
      if (!isMountedRef.current) return
      setCopied(true)
      notify(locale === "id" ? "Perintah /verify disalin." : "Verification command copied.", "success")
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800)
    } catch {
      if (!isMountedRef.current) return
      notify(locale === "id" ? "Gagal menyalin perintah." : "Failed to copy command.", "error")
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

  return (
    <BlurFade className="mx-auto max-w-3xl space-y-6">
      <MagicPageHeader
        eyebrow="ΦARK · ACCOUNT & SYNC"
        title={t.settings.title}
        description={
          locale === "id"
            ? "Identitas member, koneksi Discord & Telegram, dan preferensi ruang kerja."
            : "Member identity, Discord & Telegram sync, and workspace preferences."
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
            {locale === "id"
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

      <MagicCard className="space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass size={16} className="text-[var(--accent-phi)]" aria-hidden="true" />
            <h2 className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
              {isId ? "Identitas Trader & Profil Publik" : "Trader Identity & Public Profile"}
            </h2>
          </div>
          {profileQuery.data?.profile.publicProfileOptIn &&
          (profileQuery.data.profile.publicHandle || me?.user.id) ? (
            <Link
              to={`/p/${encodeURIComponent(profileQuery.data.profile.publicHandle || me?.user.id || "")}`}
              target="_blank"
              rel="noreferrer"
              className="font-mono-num text-xs text-[var(--accent-phi)] hover:underline"
            >
              /p/{profileQuery.data.profile.publicHandle || me?.user.id}
            </Link>
          ) : null}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (handleError) return
            saveIdentity.mutate()
          }}
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-[var(--ink-primary)]">
                {isId ? "Aktifkan Halaman Profil Publik (/p/@handle)" : "Enable Public Profile Page (/p/@handle)"}
              </p>
              <p className="text-[11px] text-[var(--ink-muted)]">
                {isId
                  ? "Dapat diakses tanpa login lengkap dengan OG preview card, Rank Φ, dan Public Dossiers."
                  : "Accessible without login with OG preview card, Φ Rank, and Public Dossiers."}
              </p>
            </div>
            <Switch
              inline
              checked={publicProfileOptIn}
              onChange={(val) => {
                setIdentityDirty(true)
                setPublicProfileOptIn(val)
              }}
              label={isId ? "Publik" : "Public"}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label={isId ? "Custom @handle" : "Custom @handle"}
              htmlFor="settings-handle"
              hint={
                handleError
                  ? undefined
                  : isId
                    ? "Huruf kecil, angka, _ atau - (3-24 karakter)."
                    : "Lowercase letters, numbers, _ or - (3-24 chars)."
              }
            >
              <Input
                id="settings-handle"
                prefix="@"
                maxLength={24}
                value={publicHandle}
                onChange={(e) => {
                  setIdentityDirty(true)
                  setPublicHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 24))
                }}
                placeholder="srikresna"
                className="font-mono-num"
              />
              {handleError ? (
                <p role="alert" className="mt-1 text-[11px] text-[var(--semantic-loss)]">
                  {handleError}
                </p>
              ) : null}
            </Field>

            <Field label={isId ? "Gaya Trading" : "Trading Style"}>
              <Select
                value={tradingStyle}
                onChange={(val) => {
                  setIdentityDirty(true)
                  setTradingStyle(val as TradingStyle | "")
                }}
                options={[
                  { value: "", label: isId ? "Belum ditentukan" : "Not specified" },
                  { value: "scalper", label: "Scalper" },
                  { value: "intraday", label: "Intraday" },
                  { value: "swing", label: "Swing" },
                  { value: "position", label: "Position" }
                ]}
              />
            </Field>

            <Field
              label={isId ? "Instrumen Utama" : "Primary Symbols"}
              htmlFor="settings-symbols"
              hint={isId ? "Pisahkan dengan koma (mis. NQ1!, ES1!, XAUUSD)." : "Comma-separated (e.g. NQ1!, ES1!, XAUUSD)."}
            >
              <Input
                id="settings-symbols"
                value={primarySymbolsRaw}
                onChange={(e) => {
                  setIdentityDirty(true)
                  setPrimarySymbolsRaw(e.target.value)
                }}
                placeholder="NQ1!, ES1!, XAUUSD"
                className="font-mono-num uppercase"
              />
            </Field>

            <Field label={isId ? "Sesi Favorit" : "Favorite Session"}>
              <Select
                value={favoriteSession}
                onChange={(val) => {
                  setIdentityDirty(true)
                  setFavoriteSession(val as FavoriteSession | "")
                }}
                options={[
                  { value: "", label: isId ? "Belum ditentukan" : "Not specified" },
                  { value: "asia", label: isId ? "Sesi Asia" : "Asia Session" },
                  { value: "london", label: isId ? "Sesi London" : "London Session" },
                  { value: "ny_am", label: "NY AM Killzone" },
                  { value: "ny_pm", label: "NY PM Session" }
                ]}
              />
            </Field>

            <Field label="Timezone">
              <Select
                value={timezone}
                onChange={(val) => {
                  setIdentityDirty(true)
                  setTimezone(val)
                }}
                options={timezoneOptions}
              />
            </Field>
          </div>

          <div className="flex justify-end">
            <ShimmerButton type="submit" disabled={saveIdentity.isPending || Boolean(handleError)}>
              {saveIdentity.isPending
                ? t.common.loading
                : isId
                  ? "Simpan Identitas Trader"
                  : "Save Trader Identity"}
            </ShimmerButton>
          </div>
        </form>
      </MagicCard>

      <MagicCard className="space-y-4 p-6">
        <div className="flex items-center gap-2">
          <Bell size={16} className="text-[var(--accent-phi)]" aria-hidden="true" />
          <h2 className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            {isId ? "Smart Reminders & Notifikasi" : "Smart Reminders & Notifications"}
          </h2>
        </div>

        <div className="space-y-3 text-xs">
          {(
            [
              {
                key: "killzone30m",
                title: isId ? "Pengingat Killzone (30 menit sebelum)" : "Killzone Reminder (30m before)",
                desc: isId
                  ? "Notifikasi sebelum London / NY AM Killzone & Macro window."
                  : "Alert before London / NY AM Killzones & Macro windows."
              },
              {
                key: "redNews30m",
                title: isId ? "Red Folder News Alert (30 menit sebelum)" : "Red Folder News Alert (30m before)",
                desc: isId
                  ? "Peringatan menjelang rilis High-Impact seperti CPI, NFP, FOMC, PPI."
                  : "Warning before High-Impact releases such as CPI, NFP, FOMC, PPI."
              },
              {
                key: "liveSession30m",
                title: isId ? "Jadwal Live Session (30 menit sebelum)" : "Live Session Reminder (30m before)",
                desc: isId
                  ? "Pengingat sebelum sesi bedah chart & Q&A dimulai."
                  : "Alert before live chart breakdowns & Q&A sessions start."
              },
              {
                key: "mentorReview",
                title: isId ? "Notifikasi Review Mentor" : "Mentor Review Alerts",
                desc: isId
                  ? "Pemberitahuan segera saat mentor selesai menilai jurnalmu."
                  : "Instant alert when a mentor finishes grading your trade journal."
              },
              {
                key: "dailyPlanStreak",
                title: isId ? "Pengingat Daily Plan & Jaga Streak" : "Daily Plan & Streak Guard",
                desc: isId
                  ? "Ingatkan jika Daily Plan hari ini belum dibuat di jam check-in."
                  : "Remind you at check-in hour if today's Daily Plan is still missing."
              }
            ] as const
          ).map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5"
            >
              <div>
                <p className="font-medium text-[var(--ink-primary)]">{item.title}</p>
                <p className="text-[11px] text-[var(--ink-muted)]">{item.desc}</p>
              </div>
              <Switch
                inline
                checked={reminderPrefs[item.key]}
                label={isId ? "Aktif" : "On"}
                onChange={(val) => {
                  setRemindersDirty(true)
                  setReminderPrefs((prev) => ({ ...prev, [item.key]: val }))
                }}
              />
            </div>
          ))}
        </div>

        <div className="grid gap-3 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2">
          <div className="space-y-2">
            <p className="font-mono-num text-[11px] font-medium tracking-wider text-[var(--ink-muted)] uppercase">
              {isId ? "Kanal Pengiriman" : "Delivery Channels"}
            </p>
            <div className="flex flex-wrap gap-3">
              <Switch
                inline
                checked={reminderPrefs.channels.inApp}
                onChange={(val) => {
                  setRemindersDirty(true)
                  setReminderPrefs((prev) => ({
                    ...prev,
                    channels: { ...prev.channels, inApp: val }
                  }))
                }}
                label="In-App Bell"
              />
              <Switch
                inline
                checked={reminderPrefs.channels.telegram}
                onChange={(val) => {
                  setRemindersDirty(true)
                  setReminderPrefs((prev) => ({
                    ...prev,
                    channels: { ...prev.channels, telegram: val }
                  }))
                }}
                label="Telegram DM"
              />
              <Switch
                inline
                checked={reminderPrefs.channels.discord}
                onChange={(val) => {
                  setRemindersDirty(true)
                  setReminderPrefs((prev) => ({
                    ...prev,
                    channels: { ...prev.channels, discord: val }
                  }))
                }}
                label="Discord DM"
              />
            </div>
          </div>

          <Field label={isId ? "Jam Check-In Daily Plan (WIB)" : "Daily Plan Check-In Hour (WIB)"}>
            <Select
              value={String(reminderPrefs.dailyCheckInHourWib)}
              onChange={(val) => {
                setRemindersDirty(true)
                setReminderPrefs((prev) => ({ ...prev, dailyCheckInHourWib: Number(val) }))
              }}
              options={Array.from({ length: 24 }, (_, hr) => ({
                value: String(hr),
                label: `${String(hr).padStart(2, "0")}:00 WIB`
              }))}
            />
          </Field>
        </div>

        <div className="flex justify-end">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={saveReminders.isPending}
            onClick={() => saveReminders.mutate(reminderPrefs)}
          >
            {saveReminders.isPending
              ? t.common.loading
              : isId
                ? "Simpan Preferensi Pengingat"
                : "Save Reminder Preferences"}
          </Button>
        </div>
      </MagicCard>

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
                      locale === "id"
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

      <MagicCard className="space-y-4 p-6">
        <h2 className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
          {t.settings.preferences}
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="text-sm text-[var(--ink-primary)]">{t.settings.language}</span>
          <SegmentedTabs
            layoutId="settings-lang-tab"
            value={locale}
            onChange={setLocale}
            options={[
              { value: "id", label: "Bahasa Indonesia" },
              { value: "en", label: "English" }
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
          <span className="text-sm text-[var(--ink-primary)]">{t.settings.theme}</span>
          <SegmentedTabs
            layoutId="settings-theme-tab"
            value={theme}
            onChange={setTheme}
            options={[
              { value: "light", label: "Swiss Light" },
              { value: "dark", label: "Obsidian Dark" }
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
          <div>
            <p className="text-sm text-[var(--ink-primary)]">
              {isId ? "Efek Suara Interaktif" : "Interactive Sound Effects"}
            </p>
            <p className="text-xs text-[var(--ink-muted)]">
              {isId
                ? "Chime halus saat buka medali, naik Rank Φ, simpan jurnal, dan navigasi tab."
                : "Subtle chimes for badge unlocks, Rank Φ promotions, saved actions, and tab switches."}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => playSound("badge_unlock", true)}
              className="gap-1.5"
            >
              <SpeakerHigh size={14} aria-hidden="true" />
              <span>{isId ? "Tes Suara" : "Preview"}</span>
            </Button>
            <Switch
              inline
              checked={soundEnabled}
              onChange={(next) => {
                setSoundEnabled(next)
                if (next) playSound("success", true)
              }}
              label={soundEnabled ? (isId ? "Aktif" : "On") : isId ? "Senyap" : "Muted"}
            />
          </div>
        </div>
      </MagicCard>

      <ConfirmDialog
        open={confirmUnlink}
        title={locale === "id" ? "Putuskan tautan Telegram?" : "Unlink Telegram account?"}
        description={
          locale === "id"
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
