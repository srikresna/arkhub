import { Suspense, lazy, useEffect, useMemo, type ReactNode } from "react"
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { AppProvider, useApp } from "./lib/context"
import { ToastProvider } from "./components/ui/Toast"
import { PhiLoadingScreen } from "./components/PhiLoadingScreen"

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
const PublicProfilePage = lazy(() =>
  import("./pages/PublicProfilePage").then((m) => ({ default: m.PublicProfilePage }))
)
const PlaybooksPage = lazy(() =>
  import("./pages/PlaybooksPage").then((m) => ({ default: m.PlaybooksPage }))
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
const PublicQuestHubPage = lazy(() =>
  import("./pages/PublicQuestHubPage").then((m) => ({ default: m.PublicQuestHubPage }))
)
const PublicQuestPage = lazy(() =>
  import("./pages/PublicQuestPage").then((m) => ({ default: m.PublicQuestPage }))
)
const EmbedQuestPage = lazy(() =>
  import("./pages/EmbedQuestPage").then((m) => ({ default: m.EmbedQuestPage }))
)
const TmaQuestPage = lazy(() =>
  import("./pages/TmaQuestPage").then((m) => ({ default: m.TmaQuestPage }))
)
const MemberQuestPage = lazy(() =>
  import("./pages/MemberQuestPage").then((m) => ({ default: m.MemberQuestPage }))
)
const AdminQuestsPage = lazy(() =>
  import("./pages/AdminQuestsPage").then((m) => ({ default: m.AdminQuestsPage }))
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

function readStoredLocale(): "id" | "en" {
  try {
    return localStorage.getItem("phark_locale") === "en" ? "en" : "id"
  } catch {
    return "id"
  }
}

function RouteFallback({
  label,
  fullPage = false,
  locale
}: {
  label?: string
  fullPage?: boolean
  locale?: "id" | "en"
}) {
  return (
    <PhiLoadingScreen
      variant={fullPage ? "full" : "inline"}
      label={label}
      locale={locale ?? readStoredLocale()}
    />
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
      ["/q", "Daily Chart Quest"],
      ["/app/journal/new", t.desk.logNewTrade],
      ["/app/journal", t.nav.journal],
      ["/app/sessions", t.nav.sessions],
      ["/app/plans", t.nav.plans],
      ["/app/playbooks", t.nav.playbooks],
      ["/app/quest", "Daily Quest"],
      ["/app/community-plans", t.nav.communityPlans],
      ["/app/challenges", t.nav.challenges],
      ["/app/leaderboard", t.nav.leaderboard],
      ["/app/profile", t.nav.profile],
      ["/app/schedule", t.nav.schedule],
      ["/app/library", t.nav.library],
      ["/app/settings", t.nav.settings],
      ["/app", t.nav.desk],
      ["/admin/quests", "Quest Curator"],
      ["/admin/members", t.nav.members],
      ["/admin/roles", t.nav.roles],
      ["/admin/reviews", t.nav.reviews],
      ["/admin/content", t.nav.content],
      ["/admin/sync-logs", t.nav.syncLogs]
    ]
    const matched = titleMap.find(([prefix]) =>
      prefix === "/app" ? pathname === "/app" : pathname.startsWith(prefix)
    )
    document.title = matched ? `${matched[1]} | ΦARK` : "ΦARK | Time & Price Trading Desk"
  }, [pathname, t])

  return null
}

function ProtectedLayout() {
  const { me, meLoading, t, locale } = useApp()

  if (meLoading) {
    return <RouteFallback label={t.common.loading} locale={locale} fullPage />
  }

  if (!me) {
    return <Navigate to="/auth/login" replace />
  }

  return (
    <Suspense fallback={<RouteFallback label={t.common.loading} locale={locale} fullPage />}>
      <AppShell>
        <Suspense fallback={<RouteFallback label={t.common.loading} locale={locale} />}>
          <Outlet />
        </Suspense>
      </AppShell>
    </Suspense>
  )
}

function RoleGuard({
  requireAdmin = false,
  requireMentor = false,
  requireMentorOrAdmin = false,
  children
}: {
  requireAdmin?: boolean
  requireMentor?: boolean
  requireMentorOrAdmin?: boolean
  children: ReactNode
}) {
  const { me } = useApp()

  if (requireAdmin && !me?.isAdmin) {
    return <Navigate to="/app" replace />
  }

  if (requireMentor && !me?.isMentor) {
    return <Navigate to="/app" replace />
  }

  if (requireMentorOrAdmin && !(me?.isMentor || me?.isAdmin)) {
    return <Navigate to="/app" replace />
  }

  return <>{children}</>
}

function AppRuntimeLayout() {
  return (
    <AppProvider>
      <ToastProvider>
        <RouteTitleSync />
        <Suspense fallback={<RouteFallback fullPage />}>
          <Outlet />
        </Suspense>
      </ToastProvider>
    </AppProvider>
  )
}

export function App({ queryClient }: { queryClient?: QueryClient } = {}) {
  const resolvedQueryClient = useMemo(
    () => queryClient ?? createDefaultQueryClient(),
    [queryClient]
  )

  return (
    <QueryClientProvider client={resolvedQueryClient}>
      <BrowserRouter useTransitions={false}>
        <Routes>
          <Route
            path="/embed/q/:slug"
            element={
              <Suspense fallback={<div className="min-h-[320px] w-full" />}>
                <EmbedQuestPage />
              </Suspense>
            }
          />
          <Route
            path="/tma/quest"
            element={
              <Suspense fallback={<div className="min-h-dvh w-full" />}>
                <TmaQuestPage />
              </Suspense>
            }
          />
          <Route
            path="/tma/quest/:slug"
            element={
              <Suspense fallback={<div className="min-h-dvh w-full" />}>
                <TmaQuestPage />
              </Suspense>
            }
          />

          <Route element={<AppRuntimeLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/auth/login" element={<AuthPage mode="login" />} />
            <Route path="/auth/register" element={<AuthPage mode="register" />} />
            <Route path="/j/:slug" element={<PublicJournalPage />} />
            <Route path="/p/:handle" element={<PublicProfilePage />} />
            <Route path="/q" element={<PublicQuestHubPage />} />
            <Route path="/q/:slug" element={<PublicQuestPage />} />

            <Route element={<ProtectedLayout />}>
              <Route path="/app" element={<CommandDeskPage />} />
              <Route path="/app/journal" element={<JournalPage />} />
              <Route path="/app/journal/new" element={<JournalFormPage />} />
              <Route path="/app/journal/:id/edit" element={<JournalFormPage />} />
              <Route path="/app/journal/:id/share" element={<JournalSharePage />} />
              <Route path="/app/journal/:id" element={<JournalDetailPage />} />
              <Route path="/app/sessions" element={<SessionsPage />} />
              <Route path="/app/plans" element={<PlansPage />} />
              <Route path="/app/playbooks" element={<PlaybooksPage />} />
              <Route path="/app/quest" element={<MemberQuestPage />} />
              <Route path="/app/quest/:slug" element={<MemberQuestPage />} />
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
                path="/admin/quests"
                element={
                  <RoleGuard requireMentorOrAdmin>
                    <AdminQuestsPage />
                  </RoleGuard>
                }
              />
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
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
