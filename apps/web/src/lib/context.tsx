import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { getDictionary, type Dictionary, type Locale, type ThemeMode } from "@phark/shared"
import { api, ApiError, type MeResponse } from "./api"

interface AppContextValue {
  theme: ThemeMode
  setTheme: (theme: ThemeMode) => void
  toggleTheme: () => void
  locale: Locale
  setLocale: (locale: Locale) => void
  t: Dictionary
  me: MeResponse | null
  meLoading: boolean
  refreshMe: () => Promise<void>
  signOut: () => Promise<void>
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem("phark_theme")
    return saved === "dark" ? "dark" : "light"
  })
  const [locale, setLocaleState] = useState<Locale>(() => {
    const saved = localStorage.getItem("phark_locale")
    return saved === "en" ? "en" : "id"
  })

  const { data: meData, isLoading: meLoading } = useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      try {
        return await api.me.get()
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          return null
        }
        throw err
      }
    },
    retry: false,
    staleTime: 30_000
  })

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle("dark", theme === "dark")
    localStorage.setItem("phark_theme", theme)
  }, [theme])

  useEffect(() => {
    document.documentElement.lang = locale
    localStorage.setItem("phark_locale", locale)
  }, [locale])

  useEffect(() => {
    if (meData?.user) {
      const savedTheme = localStorage.getItem("phark_theme")
      if (!savedTheme && meData.user.theme !== theme) {
        setThemeState(meData.user.theme)
      }
      const savedLocale = localStorage.getItem("phark_locale")
      if (!savedLocale && meData.user.locale !== locale) {
        setLocaleState(meData.user.locale)
      }
    }
  }, [meData?.user.id])

  const setTheme = (next: ThemeMode) => {
    setThemeState(next)
    localStorage.setItem("phark_theme", next)
    if (meData?.user) {
      queryClient.setQueryData<MeResponse | null>(["me"], (prev) =>
        prev ? { ...prev, user: { ...prev.user, theme: next } } : prev
      )
      api.me.updatePreferences({ theme: next }).catch(() => undefined)
    }
  }

  const toggleTheme = () => {
    setTheme(theme === "light" ? "dark" : "light")
  }

  const setLocale = (next: Locale) => {
    setLocaleState(next)
    localStorage.setItem("phark_locale", next)
    if (meData?.user) {
      queryClient.setQueryData<MeResponse | null>(["me"], (prev) =>
        prev ? { ...prev, user: { ...prev.user, locale: next } } : prev
      )
      api.me.updatePreferences({ locale: next }).catch(() => undefined)
    }
  }

  const refreshMe = async () => {
    const fresh = await queryClient.fetchQuery({
      queryKey: ["me"],
      queryFn: async () => {
        try {
          return await api.me.get()
        } catch (err) {
          if (err instanceof ApiError && err.status === 401) {
            return null
          }
          throw err
        }
      },
      staleTime: 0
    })
    queryClient.setQueryData(["me"], fresh)
  }

  const signOut = async () => {
    await api.auth.signOut().catch(() => undefined)
    queryClient.setQueryData(["me"], null)
    queryClient.clear()
  }

  return (
    <AppContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        locale,
        setLocale,
        t: getDictionary(locale),
        me: meData ?? null,
        meLoading,
        refreshMe,
        signOut
      }}
    >
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) {
    throw new Error("useApp must be used inside AppProvider")
  }
  return ctx
}

export function useOptionalTheme(): ThemeMode | null {
  const ctx = useContext(AppContext)
  return ctx?.theme ?? null
}
