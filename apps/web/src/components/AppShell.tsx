import { useEffect, useState, type ReactNode } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import {
  ArrowSquareOut, BookOpenText, Books, CalendarBlank, CaretDown, ChartLineUp, Clock, Compass, Crosshair, Flame,
  FolderSimpleUser, GearSix, GlobeHemisphereWest, Key, List, ListChecks, Notebook, Pulse,
  SidebarSimple, SignOut, SlidersHorizontal, TerminalWindow, Tray, Trophy, UserCircle, X
} from "@phosphor-icons/react"
import { api } from "../lib/api"
import { useApp } from "../lib/context"
import { PHARK_EASE } from "../lib/motion"
import { getWatchUrl } from "../lib/watchUrl"
import { AnimatedThemeToggler } from "./magic/MagicPrimitives"
import { Badge, SegmentedTabs } from "./ui/Primitives"
import { BrandMark } from "./BrandMark"
import { MilestoneCelebration } from "./MilestoneCelebration"
import { NotificationBell } from "./NotificationBell"
import { cn } from "../lib/cn"

interface NavItem {
  to: string
  label: string
  icon: typeof Compass
  external?: boolean
  hint?: string
}

interface NavGroup {
  id: string
  label: string
  items: NavItem[]
}

export function AppShell({ children }: { children: ReactNode }) {
  const { me, t, theme, toggleTheme, locale, setLocale, signOut } = useApp()
  const reduced = useReducedMotion()
  const location = useLocation()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [avatarError, setAvatarError] = useState(false)
  const [adminExpanded, setAdminExpanded] = useState(() =>
    location.pathname.startsWith("/admin")
  )

  useEffect(() => {
    setAvatarError(false)
  }, [me?.user.image])

  const gamificationQuery = useQuery({
    queryKey: ["gamification", "me"],
    queryFn: () => api.gamification.me(),
    enabled: Boolean(me?.user),
    staleTime: 30_000
  })

  useEffect(() => {
    if (location.pathname.startsWith("/admin")) {
      setAdminExpanded(true)
    }
  }, [location.pathname])

  useEffect(() => {
    if (!mobileMenuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [mobileMenuOpen])

  const watchUrl = getWatchUrl()
  const researchWikiUrl = "https://research.srikresna.tech"
  const researchWikiLabel = locale === "id" ? "Wiki Riset" : "Research Wiki"
  const researchWikiHint =
    locale === "id"
      ? "Dokumentasi model, backtest PIT, dan kurikulum makro"
      : "Model specs, PIT backtests, and macro curriculum"

  const memberGroups: NavGroup[] = [
    {
      id: "desk",
      label: t.nav.tradingDeskGroup,
      items: [
        { to: "/app", label: t.nav.desk, icon: Compass },
        { to: "/app/sessions", label: t.nav.sessions, icon: Clock },
        { to: "/app/plans", label: t.nav.plans, icon: Notebook },
        { to: "/app/playbooks", label: t.nav.playbooks, icon: ListChecks },
        { to: "/app/journal", label: t.nav.journal, icon: ChartLineUp },
        { to: watchUrl, label: t.nav.watch, icon: TerminalWindow, external: true, hint: t.nav.watchHint },
        { to: researchWikiUrl, label: researchWikiLabel, icon: Books, external: true, hint: researchWikiHint }
      ]
    },
    {
      id: "arena",
      label: t.nav.communityArenaGroup,
      items: [
        { to: "/app/quest", label: "Daily Quest", icon: Crosshair },
        { to: "/app/community-plans", label: t.nav.communityPlans, icon: GlobeHemisphereWest },
        { to: "/app/challenges", label: t.nav.challenges, icon: Flame },
        { to: "/app/leaderboard", label: t.nav.leaderboard, icon: Trophy }
      ]
    },
    {
      id: "edu",
      label: t.nav.educationLiveGroup,
      items: [
        { to: "/app/schedule", label: t.nav.schedule, icon: CalendarBlank },
        { to: "/app/library", label: t.nav.library, icon: BookOpenText }
      ]
    }
  ]

  const adminLinks: NavItem[] = [
    ...(me?.isMentor ? [{ to: "/admin/reviews", label: t.nav.reviews, icon: Tray }] : []),
    ...(me?.isMentor || me?.isAdmin
      ? [{ to: "/admin/quests", label: locale === "id" ? "Kurasi Quest" : "Quests", icon: Crosshair }]
      : []),
    ...(me?.isAdmin
      ? [
          { to: "/admin/members", label: t.nav.members, icon: FolderSimpleUser },
          { to: "/admin/roles", label: t.nav.roles, icon: Key },
          { to: "/admin/content", label: t.nav.content, icon: SlidersHorizontal },
          { to: "/admin/sync-logs", label: t.nav.syncLogs, icon: Pulse }
        ]
      : [])
  ]

  const isActive = (to: string) => {
    if (to === "/app") return location.pathname === "/app"
    return location.pathname === to || location.pathname.startsWith(`${to}/`)
  }

  const primaryRole = me?.roles[0]
  const rank = gamificationQuery.data?.gamification.rank
  const phiPoints = gamificationQuery.data?.gamification.phiPoints

  const handleSignOut = async () => {
    await signOut()
    navigate("/auth/login")
  }

  const renderNavLink = (item: NavItem, compactItem = false) => {
    const Icon = item.icon
    if (item.external) {
      return (
        <li key={item.to}>
          <a
            href={item.to}
            target="_blank"
            rel="noopener noreferrer"
            title={collapsed ? `${item.label}${item.hint ? ` · ${item.hint}` : ""}` : item.hint}
            className={cn(
              "relative flex items-center justify-between gap-2 rounded-lg border border-transparent px-2.5 text-sm transition-colors duration-150",
              compactItem ? "min-h-[36px] text-[13px]" : "min-h-[38px]",
              collapsed && "justify-center px-0",
              "text-[var(--ink-secondary)] hover:border-[var(--accent-phi)]/35 hover:bg-[var(--accent-phi-soft)]/45 hover:text-[var(--ink-primary)]"
            )}
          >
            <span className="relative z-10 flex items-center gap-3 overflow-hidden">
              <Icon size={17} weight="regular" className="shrink-0 text-[var(--accent-phi)]" aria-hidden="true" />
              {!collapsed ? <span className="truncate font-medium">{item.label}</span> : null}
            </span>
            {!collapsed ? (
              <ArrowSquareOut size={13} className="shrink-0 text-[var(--accent-phi)]" aria-hidden="true" />
            ) : null}
          </a>
        </li>
      )
    }
    const active = isActive(item.to)
    return (
      <li key={item.to}>
        <Link
          to={item.to}
          title={collapsed ? item.label : undefined}
          aria-current={active ? "page" : undefined}
          className={cn(
            "relative flex items-center gap-3 rounded-lg px-2.5 text-sm transition-colors duration-150",
            compactItem ? "min-h-[36px] text-[13px]" : "min-h-[38px]",
            collapsed && "justify-center px-0",
            active
              ? "bg-[var(--bg-subtle)] font-semibold text-[var(--ink-primary)] ring-1 ring-[var(--border-subtle)]"
              : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]/60 hover:text-[var(--ink-primary)]"
          )}
        >
          <span className="relative z-10 flex items-center gap-3 overflow-hidden">
            <Icon size={17} weight={active ? "fill" : "regular"} aria-hidden="true" />
            {!collapsed ? <span className="truncate">{item.label}</span> : null}
          </span>
        </Link>
      </li>
    )
  }

  const profileActive = isActive("/app/profile")
  const settingsActive = isActive("/app/settings")

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[var(--ink-primary)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[var(--bg-canvas)]"
      >
        Skip to content
      </a>

      <div className="flex min-h-dvh">
        <aside
          aria-label="Primary navigation"
          className={cn(
            "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-[width] duration-200 md:flex",
            collapsed ? "w-[68px]" : "w-[248px]"
          )}
        >
          <div
            className={cn(
              "flex shrink-0 items-center border-b border-[var(--border-subtle)]",
              collapsed ? "flex-col justify-center gap-1.5 px-2 py-3" : "h-16 justify-between px-4"
            )}
          >
            <Link
              to="/app"
              className="flex shrink-0 items-center gap-2 overflow-hidden"
              aria-label="ΦARK Home"
            >
              {collapsed ? (
                <BrandMark variant="mark" className="h-8 w-8 shrink-0" />
              ) : (
                <BrandMark variant="wordmark" className="h-6 w-auto" />
              )}
            </Link>
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-expanded={!collapsed}
              aria-label={collapsed ? t.nav.expand : t.nav.collapse}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
            >
              <SidebarSimple size={17} aria-hidden="true" />
            </button>
          </div>

          <nav className="min-h-0 flex-1 space-y-4 overflow-y-auto px-2.5 py-4 pb-6">
            {memberGroups.map((group, idx) => (
              <div key={group.id}>
                {!collapsed ? (
                  <p className="mb-1.5 px-2.5 text-[10px] font-semibold tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                    {group.label}
                  </p>
                ) : idx > 0 ? (
                  <div className="my-2 border-t border-[var(--border-subtle)]" />
                ) : null}
                <ul className="space-y-0.5">{group.items.map((item) => renderNavLink(item))}</ul>
              </div>
            ))}

            {adminLinks.length > 0 ? (
              <div className="pt-1">
                {!collapsed ? (
                  <button
                    type="button"
                    onClick={() => setAdminExpanded((prev) => !prev)}
                    aria-expanded={adminExpanded}
                    className="mb-1.5 flex w-full items-center justify-between rounded-md px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] text-[var(--ink-muted)] uppercase transition-colors hover:bg-[var(--bg-subtle)]/50 hover:text-[var(--ink-primary)]"
                  >
                    <span>{t.nav.adminCrm}</span>
                    <CaretDown
                      size={12}
                      className={cn(
                        "transition-transform duration-150",
                        adminExpanded ? "rotate-0" : "-rotate-90"
                      )}
                      aria-hidden="true"
                    />
                  </button>
                ) : (
                  <div className="my-2 border-t border-[var(--border-subtle)]" />
                )}
                {collapsed || adminExpanded ? (
                  <ul className="space-y-0.5">
                    {adminLinks.map((item) => renderNavLink(item, true))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </nav>

          <div className="shrink-0 border-t border-[var(--border-subtle)] p-2.5">
            {!collapsed && me?.user ? (
              <>
                <Link
                  to="/app/profile"
                  aria-current={profileActive ? "page" : undefined}
                  className={cn(
                    "mb-2 flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition-colors",
                    profileActive
                      ? "border-[var(--accent-phi)]/55 bg-[var(--accent-phi-soft)]/50"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/60"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {me.user.image && !avatarError ? (
                      <img
                        src={me.user.image}
                        alt={me.user.name}
                        onError={() => setAvatarError(true)}
                        className="h-8 w-8 shrink-0 rounded-lg border border-[var(--accent-phi)]/45 object-cover"
                      />
                    ) : (
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)] text-sm font-semibold text-[var(--accent-phi)]"
                        style={{ fontFamily: '"Times New Roman", Times, Georgia, serif' }}
                      >
                        {rank?.roman ?? "I"}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                        {me.user.name}
                      </p>
                      <p className="font-mono-num truncate text-[10px] text-[var(--accent-phi)]">
                        {rank ? `${rank.name} · ${(phiPoints ?? 0).toLocaleString()} ΦP` : t.nav.profile}
                      </p>
                    </div>
                  </div>
                  {primaryRole ? (
                    <Badge tone={primaryRole.badgeTone} className="shrink-0">
                      {primaryRole.name}
                    </Badge>
                  ) : null}
                </Link>

                <div className="grid grid-cols-2 gap-1.5">
                  <Link
                    to="/app/settings"
                    aria-current={settingsActive ? "page" : undefined}
                    className={cn(
                      "flex h-8 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-colors",
                      settingsActive
                        ? "border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                    )}
                  >
                    <GearSix size={14} weight={settingsActive ? "fill" : "regular"} aria-hidden="true" />
                    <span className="truncate">{locale === "id" ? "Akun" : "Account"}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  >
                    <SignOut size={14} aria-hidden="true" />
                    <span className="truncate">{t.nav.signOut}</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center gap-1">
                <Link
                  to="/app/profile"
                  title={t.nav.profile}
                  className={cn(
                    "flex h-9 w-full items-center justify-center rounded-lg transition-colors",
                    profileActive
                      ? "bg-[var(--bg-subtle)] text-[var(--accent-phi)]"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                  )}
                >
                  {me?.user.image && !avatarError ? (
                    <img
                      src={me.user.image}
                      alt={me.user.name}
                      onError={() => setAvatarError(true)}
                      className="h-6 w-6 rounded-md border border-[var(--accent-phi)]/45 object-cover"
                    />
                  ) : (
                    <UserCircle size={18} weight={profileActive ? "fill" : "regular"} aria-hidden="true" />
                  )}
                </Link>
                <Link
                  to="/app/settings"
                  title={t.nav.settings}
                  className={cn(
                    "flex h-9 w-full items-center justify-center rounded-lg transition-colors",
                    settingsActive
                      ? "bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                  )}
                >
                  <GearSix size={17} weight={settingsActive ? "fill" : "regular"} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title={t.nav.signOut}
                  className="flex h-9 w-full items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                >
                  <SignOut size={17} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-4 backdrop-blur-xs md:h-16 md:px-8">
            <div className="flex min-w-0 items-center gap-2 md:hidden">
              <Link to="/app" aria-label="ΦARK Home" className="shrink-0">
                <BrandMark variant="wordmark" className="h-5 w-auto" />
              </Link>
              {primaryRole ? (
                <Badge tone={primaryRole.badgeTone} className="hidden sm:inline-flex">
                  {primaryRole.name}
                </Badge>
              ) : null}
            </div>

            <div className="hidden items-center gap-2 md:flex">
              {primaryRole ? <Badge tone={primaryRole.badgeTone}>{primaryRole.name}</Badge> : null}
              {rank ? (
                <Link to="/app/profile">
                  <Badge tone="phi" className="font-mono-num">
                    {rank.roman} · {rank.name} · {(phiPoints ?? 0).toLocaleString()} ΦP
                  </Badge>
                </Link>
              ) : null}
              {me?.user.discordUserId ? <Badge tone="neutral">Discord Linked</Badge> : null}
              {me?.user.telegramUserId ? <Badge tone="neutral">Telegram Linked</Badge> : null}
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <a
                href={watchUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={t.nav.watchHint}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#785616]/80 bg-[#f6efe0] px-2.5 text-xs font-semibold text-[#5c3f0c] transition-colors hover:border-[#5c3f0c] hover:bg-[#efe3c8] dark:border-[var(--accent-phi)]/40 dark:bg-[var(--accent-phi-soft)]/45 dark:text-[var(--accent-phi)] dark:hover:border-[var(--accent-phi)] dark:hover:bg-[var(--accent-phi-soft)]"
              >
                <TerminalWindow size={14} weight="regular" aria-hidden="true" />
                <span className="hidden sm:inline">{t.nav.watch}</span>
                <span className="sm:hidden">Watch</span>
                <ArrowSquareOut size={12} aria-hidden="true" />
              </a>
              <a
                href={researchWikiUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={researchWikiHint}
                className="hidden h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] lg:inline-flex"
              >
                <Books size={14} weight="regular" aria-hidden="true" />
                <span>{researchWikiLabel}</span>
                <ArrowSquareOut size={12} aria-hidden="true" />
              </a>
              <NotificationBell />
              <SegmentedTabs
                layoutId="shell-lang"
                ariaLabel="Language switcher"
                compact
                value={locale}
                onChange={setLocale}
                options={[
                  { value: "id", label: "ID" },
                  { value: "en", label: "EN" }
                ]}
              />
              <AnimatedThemeToggler theme={theme} onToggle={toggleTheme} />
            </div>
          </header>

          <main
            id="main-content"
            className="mx-auto w-full min-w-0 max-w-[1320px] flex-1 px-4 py-6 pb-24 md:px-8 md:py-8 md:pb-12"
          >
            {children}
          </main>
        </div>
      </div>

      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-40 grid grid-cols-5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {[
          { to: "/app", label: "Desk", icon: Compass },
          { to: "/app/plans", label: "Plan", icon: Notebook },
          { to: "/app/journal", label: "Journal", icon: ChartLineUp },
          { to: "/app/challenges", label: locale === "id" ? "Misi" : "Arena", icon: Flame }
        ].map((item) => {
          const Icon = item.icon
          const active = isActive(item.to)
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "relative flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium",
                active ? "text-[var(--ink-primary)]" : "text-[var(--ink-muted)]"
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "absolute top-0 right-3 left-3 h-[2px] bg-[var(--ink-primary)] transition-opacity duration-150",
                  active ? "opacity-100" : "opacity-0"
                )}
              />
              <Icon size={20} weight={active ? "fill" : "regular"} aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          )
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-expanded={mobileMenuOpen}
          className="flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-[var(--ink-muted)]"
        >
          <List size={20} aria-hidden="true" />
          <span>{t.nav.menu}</span>
        </button>
      </nav>

      <AnimatePresence>
        {mobileMenuOpen ? (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation menu"
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduced ? undefined : { opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex justify-end bg-black/55 md:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.div
              initial={reduced ? false : { x: "100%" }}
              animate={{ x: 0 }}
              exit={reduced ? undefined : { x: "100%" }}
              transition={{ duration: 0.28, ease: PHARK_EASE }}
              className="flex h-full w-72 flex-col bg-[var(--bg-surface)] p-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-5 flex items-center justify-between">
                <BrandMark variant="wordmark" className="h-5 w-auto" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[var(--ink-secondary)]"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-4">
                {memberGroups.map((group) => (
                  <div key={group.id}>
                    <p className="mb-1.5 text-[10px] font-semibold tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                      {group.label}
                    </p>
                    {group.items.map((item) => {
                      const Icon = item.icon
                      if (item.external) {
                        return (
                          <a
                            key={item.to}
                            href={item.to}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => setMobileMenuOpen(false)}
                            className="flex min-h-[42px] items-center justify-between gap-3 rounded-lg px-2.5 text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--accent-phi-soft)]/45"
                          >
                            <span className="flex items-center gap-3">
                              <Icon size={18} className="text-[var(--accent-phi)]" aria-hidden="true" />
                              <span>{item.label}</span>
                            </span>
                            <ArrowSquareOut size={14} className="text-[var(--accent-phi)]" aria-hidden="true" />
                          </a>
                        )
                      }
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setMobileMenuOpen(false)}
                          className="flex min-h-[42px] items-center gap-3 rounded-lg px-2.5 text-sm text-[var(--ink-primary)]"
                        >
                          <Icon size={18} aria-hidden="true" />
                          <span>{item.label}</span>
                        </Link>
                      )
                    })}
                  </div>
                ))}

                <div>
                  <p className="mb-1.5 text-[10px] font-semibold tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                    {locale === "id" ? "Profil & Akun" : "Profile & Account"}
                  </p>
                  <Link
                    to="/app/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[42px] items-center gap-3 rounded-lg px-2.5 text-sm text-[var(--ink-primary)]"
                  >
                    {me?.user.image && !avatarError ? (
                      <img
                        src={me.user.image}
                        alt={me.user.name}
                        onError={() => setAvatarError(true)}
                        className="h-5 w-5 rounded-md border border-[var(--accent-phi)]/45 object-cover"
                      />
                    ) : (
                      <UserCircle size={18} aria-hidden="true" />
                    )}
                    <span>{t.nav.profile}</span>
                  </Link>
                  <Link
                    to="/app/settings"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[42px] items-center gap-3 rounded-lg px-2.5 text-sm text-[var(--ink-primary)]"
                  >
                    <GearSix size={18} aria-hidden="true" />
                    <span>{t.nav.settings}</span>
                  </Link>
                </div>

                {adminLinks.length > 0 ? (
                  <div>
                    <p className="mb-1.5 text-[10px] font-semibold tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                      {t.nav.adminCrm}
                    </p>
                    {adminLinks.map((item) => {
                      const Icon = item.icon
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setMobileMenuOpen(false)}
                          className="flex min-h-[42px] items-center gap-3 rounded-lg px-2.5 text-sm text-[var(--ink-primary)]"
                        >
                          <Icon size={18} aria-hidden="true" />
                          <span>{item.label}</span>
                        </Link>
                      )
                    })}
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="mt-4 flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] px-3 text-sm font-medium text-[var(--ink-primary)]"
              >
                <SignOut size={16} aria-hidden="true" />
                <span>{t.nav.signOut}</span>
              </button>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
      <MilestoneCelebration />
    </div>
  )
}
