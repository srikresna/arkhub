import type { Locale, ThemeMode } from "@phark/shared"
import { request } from "./http"
import type { MeResponse } from "./types"

export const authApi = {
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
  signOut: () => request("/api/auth/sign-out", { method: "POST", body: JSON.stringify({}) }),
  signInDiscord: async () => {
    const res = await request<{ url?: string }>("/api/auth/sign-in/social", {
      method: "POST",
      body: JSON.stringify({ provider: "discord", callbackURL: `${window.location.origin}/app` })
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
