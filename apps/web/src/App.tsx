import { Suspense, lazy, useEffect, useMemo, type ReactNode } from "react"
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useParams } from "react-router-dom"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { AppProvider, useApp } from "./lib/context"
import { ToastProvider } from "./components/ui/Toast"

const LandingPage = lazy(() =>
  import("./pages/LandingPage").then((m) => ({ default: m.LandingPage }))
)
const AuthPage = lazy(() =>
  import("./pages/AuthPage").then((m) => ({ default: m.AuthPage }))
)
const AppShell = lazy(() =>
  import("./components/AppShell").then((m) => ({ default: m.AppShell }))
)
const CommandDeskPage = lazy(() =>
  import("./pages/CommandDeskPage").then((m) => ({ default: m.CommandDeskPage }))
)
const JournalPage = lazy(() =>
  import("./pages/JournalPage").then((m) => ({ default: m.JournalPage }))
)
const JournalFormPage = lazy(() =>
  import("./pages/JournalFormPage").then((m) => ({ default: m.JournalFormPage }))
)
const JournalDetailPage = lazy(() =>
  import("./pages/JournalDetailPage").then((m) => ({ default: m.JournalDetailPage }))
)
const JournalSharePage = lazy(() =>
  import("./pages/JournalSharePage").then((m) => ({ default: m.JournalSharePage }))
)
const PlansPage = lazy(() =>
  import("./pages/PlansPage").then((m) => ({ default: m.PlansPage }))
)
const SessionsPage = lazy(() =>
  import("./pages/SessionsPage").then((m) => ({ default: m.SessionsPage }))
)
const CommunityPlansPage = lazy(() =>
  import("./pages/CommunityPlansPage").then((m) => ({ default: m.CommunityPlansPage }))
)
const ChallengesPage = lazy(() =>
  import("./pages/ChallengesPage").then((m) => ({ default: m.ChallengesPage }))
)
const ProfilePage = lazy(() =>
  import("./pages/ProfilePage").then((m) => ({ default: m.ProfilePage }))
)
const LeaderboardPage = lazy(() =>
  import("./pages/LeaderboardPage").then((m) => ({ default: m.LeaderboardPage }))
)
const PublicJournalPage = lazy(() =>
  import("./pages/PublicJournalPage").then((m) => ({ default: m.PublicJournalPage }))
)
const SchedulePage = lazy(() =>
  import("./pages/SchedulePage").then((m) => ({ default: m.SchedulePage }))
)
const LibraryPage = lazy(() =>
  import("./pages/LibraryPage").then((m) => ({ default: m.LibraryPage }))
)
const LibraryDetailPage = lazy(() =>
  import("./pages/LibraryPage").then((m) => ({ default: m.LibraryDetailPage }))
)
const SettingsPage = lazy(() =>
  import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage }))
)
const AdminMembersPage = lazy(() =>
  import("./pages/AdminMembersPage").then((m) => ({ default: m.AdminMembersPage }))
)
const AdminRolesPage = lazy(() =>
  import("./pages/AdminRolesPage").then((m) => ({ default: m.AdminRolesPage }))
)
const AdminReviewsPage = lazy(() =>
  import("./pages/AdminReviewsPage").then((m) => ({ default: m.AdminReviewsPage }))
)
const AdminContentPage = lazy(() =>
  import("./pages/AdminContentPage").then((m) => ({ default: m.AdminContentPage }))
)
const AdminSyncLogsPage = lazy(() =>
  import("./pages/AdminSyncLogsPage").then((m) => ({ default: m.AdminSyncLogsPage }))
)

function createDefaultQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 10 * 60_000,
        refetchOnWindowFocus: false,
        retry: 1
      }
    }
  })
}

function RouteFallback({
  label = "Loading...",
  fullPage = false
}: {
  label?: string
  fullPage?: boolean
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={
        fullPage
          ? "flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] px-6 py-12 text-[var(--ink-primary)]"
          : "mx-auto w-full max-w-3xl py-8"
      }
    >
      <div className="w-full max-w-md space-y-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center justify-between">
          <span className="font-mono-num text-[11px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
            ΦARK · {label}
          </span>
          <span className="font-editorial text-sm text-[var(--accent-phi)]">Φ</span>
        </div>
        <div className="space-y-2">
          <div className="h-3 w-3/4 animate-pulse rounded-xs bg-[var(--bg-subtle)]" />
          <div className="h-3 w-full animate-pulse rounded-xs bg-[var(--bg-subtle)]" />
          <div className="h-3 w-5/6 animate-pulse rounded-xs bg-[var(--bg-subtle)]" />
        </div>
      </div>
    </div>
  )
}

function RouteTitleSync() {
  const { pathname } = useLocation()
  const { t } = useApp()

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
  }, [pathname])

  useEffect(() => {
    const titleMap: [string, string][] = [
      ["/auth/login", t.auth.loginTitle],
      ["/auth/register", t.auth.registerTitle],
      ["/app/journal/new", t.desk.logNewTrade],
      ["/app/journal", t.nav.journal],
      ["/app/sessions", t.nav.sessions],
      ["/app/plans", t.nav.plans],
      ["/app/community-plans", t.nav.communityPlans],
      ["/app/challenges", t.nav.challenges],
      ["/app/leaderboard", t.nav.leaderboard],
      ["/app/profile", t.nav.profile],
      ["/app/schedule", t.nav.schedule],
      ["/app/library", t.nav.library],
      ["/app/settings", t.nav.settings],
      ["/app", t.nav.desk],
      ["/admin/members", t.nav.members],
      ["/admin/roles", t.nav.roles],
      ["/admin/reviews", t.nav.reviews],
      ["/admin/content", t.nav.content],
      ["/admin/sync-logs", t.nav.syncLogs]
    ]
    const matched = titleMap.find(([prefix]) =>
      prefix === "/app" ? pathname === "/app" : pathname.startsWith(prefix)
    )
    document.title = matched ? `${matched[1]} | ΦARK` : "ΦARK | Trading Community CRM & Journal"
  }, [pathname, t])

  return null
}

function ProtectedLayout() {
  const { me, meLoading, t } = useApp()

  if (meLoading) {
    return <RouteFallback label={t.common.loading} fullPage />
  }

  if (!me) {
    return <Navigate to="/auth/login" replace />
  }

  return (
    <Suspense fallback={<RouteFallback label={t.common.loading} fullPage />}>
      <AppShell>
        <Suspense fallback={<RouteFallback label={t.common.loading} />}>
          <Outlet />
        </Suspense>
      </AppShell>
    </Suspense>
  )
}

function RoleGuard({
  requireAdmin = false,
  requireMentor = false,
  children
}: {
  requireAdmin?: boolean
  requireMentor?: boolean
  children: ReactNode
}) {
  const { me } = useApp()

  if (requireAdmin && !me?.isAdmin) {
    return <Navigate to="/app" replace />
  }

  if (requireMentor && !me?.isMentor) {
    return <Navigate to="/app" replace />
  }

  return <>{children}</>
}

function PublicPerformanceRedirect() {
  const { userId } = useParams<{ userId: string }>()
  return <Navigate to={userId ? `/app/profile/${encodeURIComponent(userId)}` : "/app/profile"} replace />
}

export function App({ queryClient }: { queryClient?: QueryClient } = {}) {
  const resolvedQueryClient = useMemo(
    () => queryClient ?? createDefaultQueryClient(),
    [queryClient]
  )

  return (
    <QueryClientProvider client={resolvedQueryClient}>
      <AppProvider>
        <ToastProvider>
          <BrowserRouter>
            <RouteTitleSync />
            <Suspense fallback={<RouteFallback fullPage />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/auth/login" element={<AuthPage mode="login" />} />
                <Route path="/auth/register" element={<AuthPage mode="register" />} />
                <Route path="/j/:slug" element={<PublicJournalPage />} />

                <Route path="/p/:userId" element={<PublicPerformanceRedirect />} />

                <Route element={<ProtectedLayout />}>
                  <Route path="/app" element={<CommandDeskPage />} />
                  <Route path="/app/journal" element={<JournalPage />} />
                  <Route path="/app/journal/new" element={<JournalFormPage />} />
                  <Route path="/app/journal/:id/edit" element={<JournalFormPage />} />
                  <Route path="/app/journal/:id/share" element={<JournalSharePage />} />
                  <Route path="/app/journal/:id" element={<JournalDetailPage />} />
                  <Route path="/app/sessions" element={<SessionsPage />} />
                  <Route path="/app/plans" element={<PlansPage />} />
                  <Route path="/app/community-plans" element={<CommunityPlansPage />} />
                  <Route path="/app/challenges" element={<ChallengesPage />} />
                  <Route path="/app/leaderboard" element={<LeaderboardPage />} />
                  <Route path="/app/profile" element={<ProfilePage />} />
                  <Route path="/app/profile/:userId" element={<ProfilePage />} />
                  <Route path="/app/progress" element={<Navigate to="/app/profile" replace />} />
                  <Route path="/app/schedule" element={<SchedulePage />} />
                  <Route path="/app/library" element={<LibraryPage />} />
                  <Route path="/app/library/:id" element={<LibraryDetailPage />} />
                  <Route path="/app/settings" element={<SettingsPage />} />

                  <Route
                    path="/admin/members"
                    element={
                      <RoleGuard requireAdmin>
                        <AdminMembersPage />
                      </RoleGuard>
                    }
                  />
                  <Route
                    path="/admin/roles"
                    element={
                      <RoleGuard requireAdmin>
                        <AdminRolesPage />
                      </RoleGuard>
                    }
                  />
                  <Route
                    path="/admin/reviews"
                    element={
                      <RoleGuard requireMentor>
                        <AdminReviewsPage />
                      </RoleGuard>
                    }
                  />
                  <Route
                    path="/admin/content"
                    element={
                      <RoleGuard requireAdmin>
                        <AdminContentPage />
                      </RoleGuard>
                    }
                  />
                  <Route
                    path="/admin/sync-logs"
                    element={
                      <RoleGuard requireAdmin>
                        <AdminSyncLogsPage />
                      </RoleGuard>
                    }
                  />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </ToastProvider>
      </AppProvider>
    </QueryClientProvider>
  )
}
