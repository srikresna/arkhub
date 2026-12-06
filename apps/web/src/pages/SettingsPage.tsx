import { memo, useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import { useMutation } from "@tanstack/react-query"
import { ArrowSquareOut, Copy, DiscordLogo, PaperPlaneTilt } from "@phosphor-icons/react"
import { api } from "../lib/api"
import { useApp } from "../lib/context"
import {
  BlurFade,
  MagicCard,
  MagicPageHeader,
  ShimmerButton,
  ShineBorder
} from "../components/magic/MagicPrimitives"
import { Badge, Button, ConfirmDialog, Field, Input, SegmentedTabs } from "../components/ui/Primitives"
import { useToast } from "../components/ui/Toast"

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
  const { notify } = useToast()
  const [displayName, setDisplayName] = useState(me?.user.name ?? "")
  const [tgCode, setTgCode] = useState<{ code: string; expiresAt: string; botUsername: string } | null>(
    null
  )
  const [copied, setCopied] = useState(false)
  const [confirmUnlink, setConfirmUnlink] = useState(false)
  const [discordConnecting, setDiscordConnecting] = useState(false)
  const copyTimerRef = useRef<number | null>(null)
  const isMountedRef = useRef(true)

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
                  <a
                    href={`https://t.me/${tgCode.botUsername}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Button variant="primary" size="sm">
                      <ArrowSquareOut size={14} aria-hidden="true" />
                      <span>Open Bot</span>
                    </Button>
                  </a>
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
