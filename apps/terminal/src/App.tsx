import { Component, Suspense, lazy, useEffect, useState, type ComponentType, type ErrorInfo, type ReactNode } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowSquareOut, LockKey } from "@phosphor-icons/react"
import { TerminalProvider, useTerminal, type LocaleCode, type PageId } from "@/context/TerminalContext"
import { ApiError, watchApi } from "@/lib/api"
import {
  enterPreviewMode,
  isTerminalPreviewMode,
  PREVIEW_MODE_EVENT
} from "@/lib/previewMode"
import { useWatchStream } from "@/hooks/useWatchStream"
import { buildHubUrl, buildWikiUrl } from "@/lib/navigation"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { AppSidebar } from "@/components/AppSidebar"
import { BrandMark } from "@/components/BrandMark"
import { PageStoryRibbon } from "@/components/PageStoryRibbon"
import { PhiLoadingScreen } from "@/components/PhiLoadingScreen"
import { PreviewModeBanner } from "@/components/PreviewModeBanner"
import { ProPlaybookTour } from "@/components/ProPlaybookTour"
import { TopCommandBar } from "@/components/TopCommandBar"

export const CHUNK_RELOAD_STORAGE_KEY = "phark_watch_chunk_reload_at"
const CHUNK_RELOAD_WINDOW_MS = 60_000

const CHUNK_ERROR_PATTERNS = [
  "failed to fetch dynamically imported module",
  "importing a module script failed",
  "error loading dynamically imported module",
  "loading chunk",
  "loading css chunk",
  "chunkloaderror"
] as const

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false
  const name =
    typeof error === "object" && "name" in error && typeof error.name === "string"
      ? error.name.toLowerCase()
      : ""
  const message =
    typeof error === "string"
      ? error.toLowerCase()
      : typeof error === "object" && "message" in error && typeof error.message === "string"
        ? error.message.toLowerCase()
        : ""
  const combined = `${name} ${message}`
  return CHUNK_ERROR_PATTERNS.some((pattern) => combined.includes(pattern))
}

export function attemptOneShotChunkReload(
  storage?: Pick<Storage, "getItem" | "setItem"> | null,
  reloadFn?: () => void,
  nowMs = Date.now()
): boolean {
  const store = storage === undefined
    ? (typeof window !== "undefined" ? window.sessionStorage : null)
    : storage
  if (store) {
    try {
      const prevRaw = store.getItem(CHUNK_RELOAD_STORAGE_KEY)
      const prevMs = prevRaw ? Number(prevRaw) : 0
      if (Number.isFinite(prevMs) && prevMs > 0 && nowMs - prevMs < CHUNK_RELOAD_WINDOW_MS) {
        return false
      }
      store.setItem(CHUNK_RELOAD_STORAGE_KEY, String(nowMs))
    } catch {
      return false
    }
  }
  const doReload = reloadFn ?? (typeof window !== "undefined" ? () => window.location.reload() : null)
  if (!doReload) return false
  doReload()
  return true
}

export function buildSsoLoginUrl(currentUrl?: string): string {
  const base = buildHubUrl("/auth/login")
  const raw = currentUrl ?? (typeof window !== "undefined" ? window.location.href : "")
  if (!raw) return base
  const sep = base.includes("?") ? "&" : "?"
  return `${base}${sep}returnTo=${encodeURIComponent(raw)}`
}

export function resolveWorkspaceMountKey(page: PageId): string {
  if (
    page === "macro_compass" ||
    page.startsWith("macro_") ||
    page.startsWith("liq_") ||
    page.startsWith("risk_")
  ) {
    return "macro"
  }
  if (page.startsWith("flow_")) return "flow"
  if (page.startsWith("events_")) return "events"
  if (page.startsWith("desk_")) return "desk"
  return page
}

function lazyWithChunkRecovery<T extends ComponentType<any>>(
  loader: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    try {
      return await loader()
    } catch (error) {
      if (isChunkLoadError(error)) {
        attemptOneShotChunkReload()
      }
      throw error
    }
  })
}

interface WorkspaceErrorBoundaryProps {
  readonly locale: LocaleCode
  readonly resetKey: string
  readonly overlay?: boolean
  readonly onReset?: () => void
  readonly children: ReactNode
}

interface WorkspaceErrorBoundaryState {
  readonly hasError: boolean
  readonly isChunkError: boolean
}

export class WorkspaceErrorBoundary extends Component<
  WorkspaceErrorBoundaryProps,
  WorkspaceErrorBoundaryState
> {
  override state: WorkspaceErrorBoundaryState = { hasError: false, isChunkError: false }

  static getDerivedStateFromError(error: Error): WorkspaceErrorBoundaryState {
    return { hasError: true, isChunkError: isChunkLoadError(error) }
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[phark-watch] UI boundary caught error:", error, info.componentStack)
    if (isChunkLoadError(error)) {
      attemptOneShotChunkReload()
    }
  }

  override componentDidUpdate(prevProps: WorkspaceErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, isChunkError: false })
    }
  }

  override render() {
    if (this.state.hasError) {
      const isId = this.props.locale === "id"
      if (this.props.overlay) {
        return (
          <div className="fixed right-4 bottom-4 z-50 max-w-sm rounded-[6px] border border-[var(--semantic-loss)]/45 bg-card p-3 shadow-lg">
            <div className="text-xs font-semibold text-foreground">
              {this.state.isChunkError
                ? isId
                  ? "Versi baru tersedia untuk panel ini"
                  : "Updated bundle required for this panel"
                : isId
                  ? "Panel gagal dimuat"
                  : "Overlay panel failed to load"}
            </div>
            <p className="mt-1 text-[11px] text-[var(--ink-secondary)]">
              {this.state.isChunkError
                ? isId
                  ? "Aplikasi baru saja diperbarui. Muat ulang halaman untuk mengambil modul terbaru."
                  : "The app was recently updated. Reload the page to fetch the latest module."
                : isId
                  ? "Terjadi kendala saat membuka panel ini. Aplikasi utama tetap aman."
                  : "An error occurred while opening this panel. The main workspace remains unaffected."}
            </p>
            <div className="mt-2 flex justify-end gap-1.5">
              <Button
                size="xs"
                variant="secondary"
                onClick={() => {
                  this.setState({ hasError: false, isChunkError: false })
                  this.props.onReset?.()
                }}
              >
                {isId ? "Tutup" : "Dismiss"}
              </Button>
              <Button size="xs" variant="phi" onClick={() => window.location.reload()}>
                {isId ? "Muat Ulang" : "Reload"}
              </Button>
            </div>
          </div>
        )
      }
      return (
        <Card className="mx-auto my-8 max-w-lg">
          <CardContent className="space-y-3 p-6 text-center">
            <div className="text-sm font-semibold text-foreground">
              {isId ? "Gagal memuat halaman data" : "Failed to load data page"}
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              {isId
                ? "Pembaruan tampilan tersedia atau koneksi sempat terputus. Muat ulang halaman untuk melanjutkan."
                : "A newer version is available or the connection dropped. Reload the page to continue."}
            </p>
            <div className="flex justify-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => this.setState({ hasError: false, isChunkError: false })}
              >
                {isId ? "Coba Lagi" : "Retry"}
              </Button>
              <Button size="sm" variant="phi" onClick={() => window.location.reload()}>
                {isId ? "Muat Ulang" : "Reload"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )
    }
    return this.props.children
  }
}

const WORKSPACE_LOADERS = {
  overview: () => import("@/workspaces/OverviewWorkspace").then((m) => ({ default: m.OverviewWorkspace })),
  catalog: () => import("@/workspaces/CatalogWorkspace").then((m) => ({ default: m.CatalogWorkspace })),
  asset_deepdive: () => import("@/workspaces/ImpactWorkspace").then((m) => ({ default: m.ImpactWorkspace })),
  macro: () => import("@/workspaces/MacroWorkspace").then((m) => ({ default: m.MacroWorkspace })),
  flow: () => import("@/workspaces/FlowWorkspace").then((m) => ({ default: m.FlowWorkspace })),
  events: () => import("@/workspaces/IntelWorkspace").then((m) => ({ default: m.IntelWorkspace })),
  desk: () => import("@/workspaces/desks/InstitutionalDeskWorkspace").then((m) => ({ default: m.InstitutionalDeskWorkspace })),
  quant_analogues: () => import("@/workspaces/quant/QuantAnaloguesWorkspace").then((m) => ({ default: m.QuantAnaloguesWorkspace })),
  quant_matrix: () => import("@/workspaces/quant/QuantMatrixWorkspace").then((m) => ({ default: m.QuantMatrixWorkspace })),
  quant_seasonality: () => import("@/workspaces/quant/QuantSeasonalityWorkspace").then((m) => ({ default: m.QuantSeasonalityWorkspace })),
  quant_events_audit: () => import("@/workspaces/quant/QuantEventsAuditWorkspace").then((m) => ({ default: m.QuantEventsAuditWorkspace })),
  quant_formula_api: () => import("@/workspaces/quant/QuantFormulaApiWorkspace").then((m) => ({ default: m.QuantFormulaApiWorkspace }))
} as const

function preloadWorkspaceChunk(page: PageId) {
  const key = resolveWorkspaceMountKey(page) as keyof typeof WORKSPACE_LOADERS
  const loader = WORKSPACE_LOADERS[key]
  if (loader) void loader().catch(() => undefined)
}

const CommandPalette = lazyWithChunkRecovery(() => import("@/components/CommandPalette").then((m) => ({ default: m.CommandPalette })))
const GlossaryModal = lazyWithChunkRecovery(() => import("@/components/funnel/GlossaryModal").then((m) => ({ default: m.GlossaryModal })))
const ProvenanceDrawer = lazyWithChunkRecovery(() => import("@/components/funnel/ProvenanceDrawer").then((m) => ({ default: m.ProvenanceDrawer })))
const DataHealthDrawer = lazyWithChunkRecovery(() => import("@/components/DataHealthDrawer").then((m) => ({ default: m.DataHealthDrawer })))
const CustomLabDrawer = lazyWithChunkRecovery(() => import("@/components/CustomLabDrawer").then((m) => ({ default: m.CustomLabDrawer })))
const AlertCenterDrawer = lazyWithChunkRecovery(() => import("@/components/AlertCenterDrawer").then((m) => ({ default: m.AlertCenterDrawer })))
const BeginnerTourOverlay = lazyWithChunkRecovery(() => import("@/components/BeginnerTourOverlay").then((m) => ({ default: m.BeginnerTourOverlay })))
const OverviewWorkspace = lazyWithChunkRecovery(WORKSPACE_LOADERS.overview)
const CatalogWorkspace = lazyWithChunkRecovery(WORKSPACE_LOADERS.catalog)
const ImpactWorkspace = lazyWithChunkRecovery(WORKSPACE_LOADERS.asset_deepdive)
const MacroWorkspace = lazyWithChunkRecovery(WORKSPACE_LOADERS.macro)
const FlowWorkspace = lazyWithChunkRecovery(WORKSPACE_LOADERS.flow)
const IntelWorkspace = lazyWithChunkRecovery(WORKSPACE_LOADERS.events)
const InstitutionalDeskWorkspace = lazyWithChunkRecovery(WORKSPACE_LOADERS.desk)
const QuantAnaloguesWorkspace = lazyWithChunkRecovery(WORKSPACE_LOADERS.quant_analogues)
const QuantMatrixWorkspace = lazyWithChunkRecovery(WORKSPACE_LOADERS.quant_matrix)
const QuantSeasonalityWorkspace = lazyWithChunkRecovery(WORKSPACE_LOADERS.quant_seasonality)
const QuantEventsAuditWorkspace = lazyWithChunkRecovery(WORKSPACE_LOADERS.quant_events_audit)
const QuantFormulaApiWorkspace = lazyWithChunkRecovery(WORKSPACE_LOADERS.quant_formula_api)

function WorkspaceLoadingFallback({ locale }: { readonly locale: LocaleCode }) {
  return <PhiLoadingScreen variant="inline" locale={locale} />
}

function TerminalShell() {
  const queryClient = useQueryClient()
  const {
    page, syncFromPreferences, locale, commandOpen, setCommandOpen, glossaryKey, closeGlossary,
    provenance, closeProvenance, healthDrawerOpen, setHealthDrawerOpen, customLabOpen,
    setCustomLabOpen, alertDrawerOpen, setAlertDrawerOpen, tourOpen, setTourOpen, tourDone,
    completeTour, uiMode
  } = useTerminal()

  const [previewMode, setPreviewMode] = useState<boolean>(() => isTerminalPreviewMode())

  useEffect(() => {
    if (typeof window === "undefined") return
    const onPreviewChange = () => {
      setPreviewMode(isTerminalPreviewMode())
    }
    window.addEventListener(PREVIEW_MODE_EVENT, onPreviewChange)
    return () => window.removeEventListener(PREVIEW_MODE_EVENT, onPreviewChange)
  }, [])

  const [mountedOverlays, setMountedOverlays] = useState({
    command: false, glossary: false, provenance: false, health: false, lab: false, alerts: false
  })

  useEffect(() => {
    if (typeof window === "undefined") return
    const onPreloadError = (event: Event) => {
      event.preventDefault()
      attemptOneShotChunkReload()
    }
    window.addEventListener("vite:preloadError", onPreloadError)
    return () => window.removeEventListener("vite:preloadError", onPreloadError)
  }, [])

  useEffect(() => {
    preloadWorkspaceChunk(page)
  }, [page])

  useEffect(() => {
    setMountedOverlays((prev) => {
      const next = {
        command: prev.command || commandOpen,
        glossary: prev.glossary || Boolean(glossaryKey),
        provenance: prev.provenance || Boolean(provenance),
        health: prev.health || healthDrawerOpen,
        lab: prev.lab || customLabOpen,
        alerts: prev.alerts || alertDrawerOpen
      }
      if (
        next.command === prev.command && next.glossary === prev.glossary &&
        next.provenance === prev.provenance && next.health === prev.health &&
        next.lab === prev.lab && next.alerts === prev.alerts
      ) return prev
      return next
    })
  }, [commandOpen, glossaryKey, provenance, healthDrawerOpen, customLabOpen, alertDrawerOpen])

  const bootstrapQuery = useQuery({
    queryKey: ["watch", "bootstrap"],
    queryFn: watchApi.bootstrap,
    retry: (count, err) => {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) return false
      return count < 2
    },
    retryDelay: (attempt, err) =>
      err instanceof ApiError && err.status === 429
        ? Math.min(30_000, 4_000 * 2 ** attempt)
        : Math.min(8_000, 1_000 * 2 ** attempt)
  })

  const catalogQuery = useQuery({
    queryKey: ["watch", "catalog"],
    queryFn: watchApi.catalog,
    enabled: bootstrapQuery.isSuccess,
    staleTime: 10 * 60_000
  })

  useEffect(() => {
    if (bootstrapQuery.data?.preferences) {
      syncFromPreferences(bootstrapQuery.data.preferences)
    }
  }, [bootstrapQuery.data?.preferences, syncFromPreferences])

  const { connected, lastEventUtc } = useWatchStream(bootstrapQuery.isSuccess && !previewMode)

  if (!previewMode && bootstrapQuery.error instanceof ApiError && bootstrapQuery.error.status === 401) {
    return (
      <main id="main-content" className="flex min-h-dvh items-center justify-center p-6">
        <Card className="w-full max-w-md text-center">
          <CardContent className="space-y-4 p-6">
            <div className="mx-auto flex size-10 items-center justify-center rounded-[6px] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]">
              <LockKey size={20} />
            </div>
            <div className="flex flex-col items-center">
              <div className="flex items-center gap-2">
                <BrandMark variant="wordmark" className="h-6 w-auto" />
                <span className="font-mono-num text-[11px] font-semibold tracking-[0.2em] text-[var(--ink-secondary)] uppercase">
                  WATCH
                </span>
              </div>
              <p className="mt-2 text-sm text-[var(--ink-secondary)]">
                {locale === "id"
                  ? "Masuk dengan akun ΦARK milikmu untuk membuka Macro & Flow Terminal."
                  : "Sign in with your ΦARK account to access the Macro & Flow Terminal."}
              </p>
            </div>
            <div className="flex flex-col items-center gap-2.5">
              <Button variant="phi" size="lg" className="w-full" asChild>
                <a href={buildSsoLoginUrl()}>
                  {locale === "id" ? "Masuk via ΦARK SSO" : "Sign in via ΦARK SSO"}
                  <ArrowSquareOut size={15} />
                </a>
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="lg"
                className="w-full"
                onClick={() => {
                  enterPreviewMode()
                  setPreviewMode(true)
                  void queryClient.resetQueries({ queryKey: ["watch"] })
                }}
              >
                {locale === "id" ? "Buka Pratinjau Interaktif →" : "Launch Interactive Preview →"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    )
  }

  if (bootstrapQuery.isPending && !bootstrapQuery.data) {
    return (
      <main id="main-content" tabIndex={-1} className="min-h-dvh focus:outline-none">
        <PhiLoadingScreen variant="full" locale={locale} />
      </main>
    )
  }

  if (bootstrapQuery.isError && !bootstrapQuery.data) {
    return (
      <main id="main-content" className="flex min-h-dvh items-center justify-center p-6">
        <Card className="w-full max-w-lg">
          <CardContent className="space-y-3 p-6 text-center">
            <div className="text-sm font-semibold text-foreground">
              {locale === "id" ? "Data makro belum dapat dimuat" : "Unable to load macro data"}
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              {locale === "id"
                ? "Koneksi ke layanan data sedang terganggu. Coba muat ulang dalam beberapa saat."
                : "The data service is temporarily unreachable. Please retry in a moment."}
            </p>
            <div className="flex justify-center gap-2">
              <Button size="sm" variant="phi" onClick={() => void bootstrapQuery.refetch()}>
                {locale === "id" ? "Coba Lagi" : "Retry"}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => window.location.reload()}>
                {locale === "id" ? "Muat Ulang" : "Reload"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    )
  }

  const latestSync =
    lastEventUtc ??
    bootstrapQuery.data?.syncStates
      .map((s) => s.lastSyncUtc)
      .sort()
      .reverse()[0] ??
    null

  const impactAssets = (bootstrapQuery.data?.impact?.assets ?? []).map((a) => ({
    symbol: a.symbol,
    name: a.name,
    verdict: a.verdict
  }))

  const mountKey = resolveWorkspaceMountKey(page)
  const isFlowPage = mountKey === "flow"
  const isEventsPage = mountKey === "events"
  const isDeskPage = mountKey === "desk"
  const isMacroPage = mountKey === "macro"

  return (
    <TooltipProvider>
      <div className="flex min-h-dvh w-full overflow-x-clip">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[90] focus:rounded-[4px] focus:border focus:border-[var(--accent-phi)] focus:bg-card focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-foreground focus:shadow-lg"
        >
          {locale === "id" ? "Loncat ke konten utama" : "Skip to content"}
        </a>
        <AppSidebar
          assets={impactAssets}
          sseConnected={connected}
          lastSyncUtc={latestSync}
          catalogCount={catalogQuery.data?.totalSeries}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <TopCommandBar
            sseConnected={connected}
            lastSyncUtc={latestSync}
            authenticated={bootstrapQuery.isSuccess && !previewMode}
          />
          {previewMode && (
            <PreviewModeBanner locale={locale} buildLoginUrl={buildSsoLoginUrl} />
          )}

          <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1520px] flex-1 p-3 focus:outline-none sm:p-5">
            <PageStoryRibbon />
            <WorkspaceErrorBoundary locale={locale} resetKey={page}>
              <Suspense fallback={<WorkspaceLoadingFallback locale={locale} />}>
                <div key={mountKey} className="ark-page-enter">
                  {page === "overview" && <OverviewWorkspace />}
                  {page === "catalog" && <CatalogWorkspace />}
                  {page === "asset_deepdive" && <ImpactWorkspace />}
                  {isMacroPage && <MacroWorkspace />}
                  {isFlowPage && <FlowWorkspace />}
                  {isEventsPage && <IntelWorkspace />}
                  {isDeskPage && <InstitutionalDeskWorkspace />}
                  {page === "quant_analogues" && <QuantAnaloguesWorkspace />}
                  {page === "quant_matrix" && <QuantMatrixWorkspace />}
                  {page === "quant_seasonality" && <QuantSeasonalityWorkspace />}
                  {page === "quant_events_audit" && <QuantEventsAuditWorkspace />}
                  {page === "quant_formula_api" && <QuantFormulaApiWorkspace />}
                </div>
              </Suspense>
            </WorkspaceErrorBoundary>
          </main>

          <footer className="mx-auto mt-4 flex w-full max-w-[1520px] flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-[11px] text-[var(--ink-muted)]">
            <span>
              ΦARK WATCH · Glass-Box Macro &amp; Flow Terminal · EOD-First · Analytical &amp; educational reference.
            </span>
            <a
              href={buildWikiUrl("/", locale)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[var(--accent-phi)] hover:underline"
            >
              research.srikresna.tech
              <ArrowSquareOut size={11} aria-hidden="true" />
            </a>
          </footer>
        </div>

        {(commandOpen || mountedOverlays.command) && (
          <WorkspaceErrorBoundary
            locale={locale}
            resetKey={`cmd-${String(commandOpen)}`}
            overlay
            onReset={() => setCommandOpen(false)}
          >
            <Suspense fallback={null}>
              <CommandPalette assets={impactAssets} />
            </Suspense>
          </WorkspaceErrorBoundary>
        )}
        {(provenance || mountedOverlays.provenance) && (
          <WorkspaceErrorBoundary
            locale={locale}
            resetKey={`prov-${provenance ? `${provenance.kind}:${provenance.kind === "pillar" ? provenance.block : provenance.kind === "receipt" ? provenance.receipt.id : provenance.seriesId}` : ""}`}
            overlay
            onReset={closeProvenance}
          >
            <Suspense
              fallback={
                provenance ? (
                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-busy="true"
                    aria-label={locale === "id" ? "Memuat panel audit" : "Loading audit receipt"}
                    className="floating-layer fixed inset-y-0 right-0 z-50 w-full max-w-[min(42rem,calc(100vw-1rem))] border-l border-border bg-card p-5 text-xs text-[var(--ink-muted)]"
                  >
                    {locale === "id" ? "Memuat panel audit..." : "Loading audit receipt..."}
                  </div>
                ) : null
              }
            >
              <ProvenanceDrawer />
            </Suspense>
          </WorkspaceErrorBoundary>
        )}
        {(glossaryKey || mountedOverlays.glossary) && (
          <WorkspaceErrorBoundary
            locale={locale}
            resetKey={`gloss-${glossaryKey ?? ""}`}
            overlay
            onReset={closeGlossary}
          >
            <Suspense fallback={null}>
              <GlossaryModal />
            </Suspense>
          </WorkspaceErrorBoundary>
        )}
        {(healthDrawerOpen || mountedOverlays.health) && (
          <WorkspaceErrorBoundary
            locale={locale}
            resetKey={`health-${String(healthDrawerOpen)}`}
            overlay
            onReset={() => setHealthDrawerOpen(false)}
          >
            <Suspense fallback={null}>
              <DataHealthDrawer
                open={healthDrawerOpen}
                onOpenChange={setHealthDrawerOpen}
                sseConnected={connected}
                lastSyncUtc={latestSync}
              />
            </Suspense>
          </WorkspaceErrorBoundary>
        )}
        {(customLabOpen || mountedOverlays.lab) && (
          <WorkspaceErrorBoundary
            locale={locale}
            resetKey={`lab-${String(customLabOpen)}`}
            overlay
            onReset={() => setCustomLabOpen(false)}
          >
            <Suspense fallback={null}>
              <CustomLabDrawer />
            </Suspense>
          </WorkspaceErrorBoundary>
        )}
        {(alertDrawerOpen || mountedOverlays.alerts) && (
          <WorkspaceErrorBoundary
            locale={locale}
            resetKey={`alerts-${String(alertDrawerOpen)}`}
            overlay
            onReset={() => setAlertDrawerOpen(false)}
          >
            <Suspense fallback={null}>
              <AlertCenterDrawer />
            </Suspense>
          </WorkspaceErrorBoundary>
        )}
        {bootstrapQuery.isSuccess && (tourOpen || (page === "overview" && uiMode === "beginner" && !tourDone)) && (
          <WorkspaceErrorBoundary
            locale={locale}
            resetKey={`tour-${String(tourOpen)}`}
            overlay
            onReset={() => {
              setTourOpen(false)
              completeTour()
            }}
          >
            <Suspense fallback={null}>
              <BeginnerTourOverlay />
            </Suspense>
          </WorkspaceErrorBoundary>
        )}
        {bootstrapQuery.isSuccess && <ProPlaybookTour />}
      </div>
    </TooltipProvider>
  )
}

export function App() {
  return (
    <TerminalProvider>
      <TerminalShell />
    </TerminalProvider>
  )
}
