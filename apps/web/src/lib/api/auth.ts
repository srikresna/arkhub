import {
  startAuthentication,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON
} from "@simplewebauthn/browser"
import type { Locale, ThemeMode } from "@phark/shared"
import { request } from "./http"
import type { MeResponse } from "./types"

export interface AuthCapabilities {
  discord: boolean
  emailOtp: boolean
  passkey: boolean
  password: boolean
}

export interface PasskeyItem {
  id: string
  name: string | null
  deviceType: string | null
  backedUp: boolean | null
  createdAt: string | null
}

export const authApi = {
  capabilities: () => request<AuthCapabilities>("/api/auth/capabilities"),
  signInEmail: (email: string, password: string) =>
    request("/api/auth/sign-in/email", {
      method: "POST",
      body: JSON.stringify({ email, password })
    }),
  signUpEmail: (name: string, email: string, password: string) =>
    request("/api/auth/sign-up/email", {
      method: "POST",
      body: JSON.stringify({ name, email, password })
    }),
  sendEmailOtp: (email: string) =>
    request<{ success?: boolean }>("/api/auth/email-otp/send-verification-otp", {
      method: "POST",
      body: JSON.stringify({ email, type: "sign-in" })
    }),
  signInEmailOtp: (email: string, otp: string) =>
    request("/api/auth/sign-in/email-otp", {
      method: "POST",
      body: JSON.stringify({ email, otp })
    }),
  signInPasskey: async () => {
    const optionsJSON = await request<PublicKeyCredentialRequestOptionsJSON>(
      "/api/auth/passkey/generate-authenticate-options"
    )
    const response = await startAuthentication({ optionsJSON })
    return request("/api/auth/passkey/verify-authentication", {
      method: "POST",
      body: JSON.stringify({ response })
    })
  },
  registerPasskey: async (name?: string) => {
    const trimmed = name?.trim() ?? ""
    const qs = trimmed ? `?name=${encodeURIComponent(trimmed)}` : ""
    const optionsJSON = await request<PublicKeyCredentialCreationOptionsJSON>(
      `/api/auth/passkey/generate-register-options${qs}`
    )
    const response = await startRegistration({ optionsJSON })
    return request("/api/auth/passkey/verify-registration", {
      method: "POST",
      body: JSON.stringify(trimmed ? { response, name: trimmed } : { response })
    })
  },
  listPasskeys: () => request<PasskeyItem[]>("/api/auth/passkey/list-user-passkeys"),
  deletePasskey: (id: string) =>
    request<{ status?: boolean; ok?: boolean }>("/api/auth/passkey/delete-passkey", {
      method: "POST",
      body: JSON.stringify({ id })
    }),
  signOut: () => request("/api/auth/sign-out", { method: "POST", body: JSON.stringify({}) }),
  signInDiscord: async (callbackURL?: string) => {
    const res = await request<{ url?: string }>("/api/auth/sign-in/social", {
      method: "POST",
      body: JSON.stringify({
        provider: "discord",
        callbackURL: callbackURL ?? `${window.location.origin}/app`
      })
    })
    if (res.url) {
      window.location.href = res.url
    }
  }
}

export const meApi = {
  get: () => request<MeResponse>("/api/me"),
  updatePreferences: (payload: { locale?: Locale; theme?: ThemeMode; name?: string }) =>
    request("/api/me/preferences", { method: "PATCH", body: JSON.stringify(payload) }),
  generateTelegramCode: () =>
    request<{ code: string; expiresAt: string; botUsername: string }>("/api/me/telegram-code", {
      method: "POST"
    }),
  unlinkTelegram: () => request("/api/me/telegram", { method: "DELETE" })
}

export const mediaApi = {
  uploadCharts: (files: File[]) => {
    const form = new FormData()
    for (const file of files) {
      form.append("files", file)
    }
    return request<{
      charts: {
        imageUrl: string
        thumbUrl: string
        width: number
        height: number
        sizeBytes: number
      }[]
    }>("/api/media/charts", { method: "POST", body: form })
  },
  uploadPdf: (file: File) => {
    const form = new FormData()
    form.append("file", file)
    return request<{ fileUrl: string; filename: string; sizeBytes: number }>("/api/media/pdfs", {
      method: "POST",
      body: form
    })
  },
  uploadAvatar: (file: File) => {
    const form = new FormData()
    form.append("file", file)
    return request<{ avatarUrl: string; width: number; height: number; sizeBytes: number }>(
      "/api/media/avatar",
      {
        method: "POST",
        body: form
      }
    )
  }
}
