import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Fingerprint, Plus, ShieldCheck, Trash } from "@phosphor-icons/react"
import { api, ApiError, type PasskeyItem } from "../../lib/api"
import { MagicCard } from "../magic/MagicPrimitives"
import { Badge, Button, ConfirmDialog, Field, Input } from "../ui/Primitives"
import { useToast } from "../ui/Toast"

interface PasskeyManagerCardProps {
  readonly isId: boolean
  readonly loadingLabel: string
  readonly cancelLabel: string
}

function detectDefaultDeviceLabel(): string {
  if (typeof navigator === "undefined") return "Passkey"
  const ua = navigator.userAgent || ""
  let os = "Device"
  if (/iPhone/i.test(ua)) os = "iPhone"
  else if (/iPad/i.test(ua)) os = "iPad"
  else if (/Android/i.test(ua)) os = "Android"
  else if (/Windows/i.test(ua)) os = "Windows"
  else if (/Macintosh|Mac OS X/i.test(ua)) os = "macOS"
  else if (/Linux/i.test(ua)) os = "Linux"

  let browser = ""
  if (/Edg\//i.test(ua)) browser = "Edge"
  else if (/OPR\//i.test(ua)) browser = "Opera"
  else if (/Firefox\//i.test(ua) || /FxiOS\//i.test(ua)) browser = "Firefox"
  else if (/Chrome\//i.test(ua) || /CriOS\//i.test(ua)) browser = "Chrome"
  else if (/Safari\//i.test(ua)) browser = "Safari"

  return browser ? `${os} · ${browser}` : os
}

function formatPasskeyDate(raw: string | null, isId: boolean): string {
  if (!raw) return isId ? "Tanggal tidak tersedia" : "Date unavailable"
  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) return raw
  return parsed.toLocaleDateString(isId ? "id-ID" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric"
  })
}

export function PasskeyManagerCard({
  isId,
  loadingLabel,
  cancelLabel
}: PasskeyManagerCardProps) {
  const { notify } = useToast()
  const queryClient = useQueryClient()
  const [passkeyName, setPasskeyName] = useState("")
  const [deleteTarget, setDeleteTarget] = useState<PasskeyItem | null>(null)

  const passkeysQuery = useQuery({
    queryKey: ["auth", "passkeys"],
    queryFn: () => api.auth.listPasskeys(),
    staleTime: 30_000,
    retry: false
  })

  const registerMutation = useMutation({
    mutationFn: (name?: string) => api.auth.registerPasskey(name),
    onSuccess: () => {
      setPasskeyName("")
      void queryClient.invalidateQueries({ queryKey: ["auth", "passkeys"] })
      notify(
        isId ? "Passkey berhasil didaftarkan." : "Passkey registered successfully.",
        "success"
      )
    },
    onError: (err) => {
      if (err instanceof Error && (err.name === "NotAllowedError" || err.name === "AbortError")) {
        notify(
          isId ? "Pendaftaran Passkey dibatalkan." : "Passkey registration cancelled.",
          "info"
        )
        return
      }
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error && err.message
            ? err.message
            : isId
              ? "Gagal mendaftarkan Passkey."
              : "Failed to register Passkey."
      notify(msg, "error")
    }
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.auth.deletePasskey(id),
    onSuccess: () => {
      setDeleteTarget(null)
      void queryClient.invalidateQueries({ queryKey: ["auth", "passkeys"] })
      notify(isId ? "Passkey dihapus." : "Passkey deleted.", "info")
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError
          ? err.message
          : isId
            ? "Gagal menghapus Passkey."
            : "Failed to delete Passkey."
      notify(msg, "error")
    }
  })

  const defaultDeviceLabel = detectDefaultDeviceLabel()

  const handleRegister = (e: FormEvent) => {
    e.preventDefault()
    if (registerMutation.isPending) return
    registerMutation.mutate(passkeyName.trim() || defaultDeviceLabel)
  }

  const passkeys = Array.isArray(passkeysQuery.data) ? passkeysQuery.data : []

  return (
    <MagicCard className="space-y-5 p-6">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Fingerprint size={17} className="text-[var(--accent-phi)]" aria-hidden="true" />
            <h2 className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
              {isId ? "Passkeys (WebAuthn / Biometrik)" : "Passkeys (WebAuthn / Biometric)"}
            </h2>
          </div>
          <Badge tone="neutral">FIDO2 / WebAuthn</Badge>
        </div>

        <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
          {isId
            ? "Masuk instan tanpa kata sandi menggunakan FaceID, TouchID, Windows Hello, atau YubiKey."
            : "Sign in instantly without passwords using FaceID, TouchID, Windows Hello, or a YubiKey."}
        </p>
      </div>

      <form
        onSubmit={handleRegister}
        className="flex flex-wrap items-end gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
      >
        <div className="min-w-[200px] flex-1">
          <Field
            label={isId ? "Label Perangkat (Opsional)" : "Device Label (Optional)"}
            htmlFor="settings-passkey-name"
          >
            <Input
              id="settings-passkey-name"
              maxLength={64}
              placeholder={isId ? `Otomatis: ${defaultDeviceLabel}` : `Auto: ${defaultDeviceLabel}`}
              value={passkeyName}
              onChange={(e) => setPasskeyName(e.target.value)}
            />
          </Field>
        </div>
        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={registerMutation.isPending}
          className="gap-1.5"
        >
          <Plus size={15} aria-hidden="true" />
          <span>
            {registerMutation.isPending
              ? loadingLabel
              : isId
                ? "Daftarkan Passkey"
                : "Register Passkey"}
          </span>
        </Button>
      </form>

      {passkeysQuery.isLoading ? (
        <p className="text-xs text-[var(--ink-muted)]">{loadingLabel}</p>
      ) : passkeysQuery.isError ? (
        <p className="text-xs text-[var(--ink-muted)]">
          {isId
            ? "Layanan Passkey belum aktif di server ini."
            : "Passkey service is not enabled on this server yet."}
        </p>
      ) : passkeys.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[var(--border-subtle)] px-4 py-5 text-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Belum ada Passkey terdaftar. Tambahkan satu untuk login biometrik 1-klik."
            : "No passkeys registered yet. Add one for 1-click biometric desk sign-in."}
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
          {passkeys.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent-phi)]">
                  <ShieldCheck size={18} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                    {item.name?.trim() || (isId ? "Passkey Tanpa Nama" : "Unnamed Passkey")}
                  </p>
                  <p className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                    {item.deviceType ?? "platform"}
                    {item.backedUp ? (isId ? " · Tersinkron" : " · Synced") : ""}
                    {" · "}
                    {formatPasskeyDate(item.createdAt, isId)}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="gap-1.5 text-[var(--semantic-loss)]"
                onClick={() => setDeleteTarget(item)}
              >
                <Trash size={14} aria-hidden="true" />
                <span>{isId ? "Hapus" : "Delete"}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={isId ? "Hapus Passkey ini?" : "Delete this Passkey?"}
        description={
          isId
            ? `Perangkat "${deleteTarget?.name?.trim() || "Passkey"}" tidak akan lagi bisa digunakan untuk login biometrik ke akunmu.`
            : `"${deleteTarget?.name?.trim() || "Passkey"}" will no longer be able to sign in to your account.`
        }
        confirmLabel={isId ? "Hapus Passkey" : "Delete Passkey"}
        cancelLabel={cancelLabel}
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id)
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </MagicCard>
  )
}
