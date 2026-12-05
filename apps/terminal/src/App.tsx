import { Component, Suspense, lazy, useEffect, useState, type ErrorInfo, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowSquareOut, LockKey } from "@phosphor-icons/react"
import { TerminalProvider, useTerminal, type LocaleCode } from "@/context/TerminalContext"
import { ApiError, watchApi } from "@/lib/api"
import { useWatchStream } from "@/hooks/useWatchStream"
import { buildHubUrl, buildWikiUrl } from "@/lib/navigation"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { AppSidebar } from "@/components/AppSidebar"
import { BrandMark } from "@/components/BrandMark"
import { TopCommandBar } from "@/components/TopCommandBar"

interface WorkspaceErrorBoundaryProps {
  readonly locale: LocaleCode
  readonly resetKey: string
  readonly overlay?: boolean
  readonly onReset?: () => void
  readonly children: ReactNode
}

interface WorkspaceErrorBoundaryState {
  readonly hasError: boolean
}

class WorkspaceErrorBoundary extends Component<
  WorkspaceErrorBoundaryProps,
  WorkspaceErrorBoundaryState
> {
  override state: WorkspaceErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): WorkspaceErrorBoundaryState {
    return { hasError: true }
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[phark-watch] UI boundary caught error:", error, info.componentStack)
  }

  override componentDidUpdate(prevProps: WorkspaceErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false })
    }
  }

  override render() {
    if (this.state.hasError) {
      const isId = this.props.locale === "id"
      if (this.props.overlay) {
        return (
          <div className="fixed right-4 bottom-4 z-50 max-w-sm rounded-[6px] border border-[var(--semantic-loss)]/45 bg-card p-3 shadow-lg">
            <div className="text-xs font-semibold text-foreground">
              {isId ? "Panel gagal dimuat" : "Overlay panel failed to load"}
            </div>
            <p className="mt-1 text-[11px] text-[var(--ink-secondary)]">
              {isId
                ? "Terjadi kendala saat membuka panel ini. Aplikasi utama tetap aman."
                : "An error occurred while opening this panel. The main workspace remains unaffected."}
            </p>
            <div className="mt-2 flex justify-end gap-1.5">
              <Button
                size="xs"
                variant="secondary"
                onClick={() => {
                  this.setState({ hasError: false })
                  this.props.onReset?.()
                }}
              >
                {isId ? "Tutup" : "Dismiss"}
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
              <Button size="sm" variant="secondary" onClick={() => this.setState({ hasError: false })}>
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

const CommandPalette = lazy(() =>
  import("@/components/CommandPalette").then((m) => ({ default: m.CommandPalette }))
)
const GlossaryModal = lazy(() =>
  import("@/components/funnel/GlossaryModal").then((m) => ({ default: m.GlossaryModal }))
)
const ProvenanceDrawer = lazy(() =>
  import("@/components/funnel/ProvenanceDrawer").then((m) => ({ default: m.ProvenanceDrawer }))
)
const DataHealthDrawer = lazy(() =>
  import("@/components/DataHealthDrawer").then((m) => ({ default: m.DataHealthDrawer }))
)
const CustomLabDrawer = lazy(() =>
  import("@/components/CustomLabDrawer").then((m) => ({ default: m.CustomLabDrawer }))
)
const AlertCenterDrawer = lazy(() =>
  import("@/components/AlertCenterDrawer").then((m) => ({ default: m.AlertCenterDrawer }))
)
const BeginnerTourOverlay = lazy(() =>
  import("@/components/BeginnerTourOverlay").then((m) => ({ default: m.BeginnerTourOverlay }))
)
const OverviewWorkspace = lazy(() =>
  import("@/workspaces/OverviewWorkspace").then((m) => ({ default: m.OverviewWorkspace }))
)
const CatalogWorkspace = lazy(() =>
  import("@/workspaces/CatalogWorkspace").then((m) => ({ default: m.CatalogWorkspace }))
)
const ImpactWorkspace = lazy(() =>
  import("@/workspaces/ImpactWorkspace").then((m) => ({ default: m.ImpactWorkspace }))
)
const MacroWorkspace = lazy(() =>
  import("@/workspaces/MacroWorkspace").then((m) => ({ default: m.MacroWorkspace }))
)
const FlowWorkspace = lazy(() =>
  import("@/workspaces/FlowWorkspace").then((m) => ({ default: m.FlowWorkspace }))
)
const IntelWorkspace = lazy(() =>
  import("@/workspaces/IntelWorkspace").then((m) => ({ default: m.IntelWorkspace }))
)
const InstitutionalDeskWorkspace = lazy(() =>
  import("@/workspaces/desks/InstitutionalDeskWorkspace").then((m) => ({
    default: m.InstitutionalDeskWorkspace
  }))
)
const QuantAnaloguesWorkspace = lazy(() =>
  import("@/workspaces/quant/QuantAnaloguesWorkspace").then((m) => ({
    default: m.QuantAnaloguesWorkspace
  }))
)
const QuantMatrixWorkspace = lazy(() =>
  import("@/workspaces/quant/QuantMatrixWorkspace").then((m) => ({
    default: m.QuantMatrixWorkspace
  }))
)
const QuantSeasonalityWorkspace = lazy(() =>
  import("@/workspaces/quant/QuantSeasonalityWorkspace").then((m) => ({
    default: m.QuantSeasonalityWorkspace
  }))
)
const QuantEventsAuditWorkspace = lazy(() =>
  import("@/workspaces/quant/QuantEventsAuditWorkspace").then((m) => ({
    default: m.QuantEventsAuditWorkspace
  }))
)
const QuantFormulaApiWorkspace = lazy(() =>
  import("@/workspaces/quant/QuantFormulaApiWorkspace").then((m) => ({
    default: m.QuantFormulaApiWorkspace
  }))
)

function WorkspaceLoadingFallback({ locale }: { readonly locale: LocaleCode }) {
  return (
    <div className="space-y-4 py-1" aria-busy="true">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-card px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="h-7 w-16 animate-pulse rounded-[4px] bg-secondary/80" />
          <div className="h-7 w-20 animate-pulse rounded-[4px] bg-secondary/70" />
          <div className="h-7 w-20 animate-pulse rounded-[4px] bg-secondary/70" />
          <div className="h-7 w-16 animate-pulse rounded-[4px] bg-secondary/70" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-7 w-24 animate-pulse rounded-[4px] bg-secondary/70" />
          <div className="h-7 w-20 animate-pulse rounded-[4px] bg-secondary/70" />
        </div>
      </div>

      <div className="space-y-2 rounded-[6px] border border-border bg-card/80 px-3.5 py-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 space-y-1.5">
            <div className="h-3 w-28 animate-pulse rounded-[3px] bg-secondary/80" />
            <div className="h-4 w-3/4 max-w-xl animate-pulse rounded-[3px] bg-secondary/70" />
          </div>
          <div className="h-5 w-20 shrink-0 animate-pulse rounded-[4px] bg-secondary/80" />
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="h-5 w-48 animate-pulse rounded-[4px] bg-secondary/80" />
          <div className="h-4 w-28 animate-pulse rounded-[4px] bg-secondary/60" />
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="h-32 animate-pulse rounded-[6px] border border-border bg-card/70" />
          <div className="h-32 animate-pulse rounded-[6px] border border-border bg-card/70" />
          <div className="h-32 animate-pulse rounded-[6px] border border-border bg-card/70" />
        </div>
      </div>

      <div className="h-56 animate-pulse rounded-[6px] border border-border bg-card/60" />

      <div className="text-[11px] text-[var(--ink-muted)]">
        {locale === "id" ? "Memuat data..." : "Loading data..."}
      </div>
    </div>
  )
}

function TerminalShell() {
  const {
    page,
    syncFromPreferences,
    locale,
    commandOpen,
    setCommandOpen,
    glossaryKey,
    closeGlossary,
    provenance,
    closeProvenance,
    healthDrawerOpen,
    setHealthDrawerOpen,
    customLabOpen,
    setCustomLabOpen,
    alertDrawerOpen,
    setAlertDrawerOpen,
    tourOpen,
    setTourOpen,
    tourDone,
    completeTour,
    uiMode
  } = useTerminal()

  const [mountCommand, setMountCommand] = useState(false)
  const [mountGlossary, setMountGlossary] = useState(false)
  const [mountProvenance, setMountProvenance] = useState(false)
  const [mountHealth, setMountHealth] = useState(false)
  const [mountLab, setMountLab] = useState(false)
  const [mountAlerts, setMountAlerts] = useState(false)

  useEffect(() => {
    if (commandOpen && !mountCommand) setMountCommand(true)
  }, [commandOpen, mountCommand])

  useEffect(() => {
    if (glossaryKey && !mountGlossary) setMountGlossary(true)
  }, [glossaryKey, mountGlossary])

  useEffect(() => {
    if (provenance && !mountProvenance) setMountProvenance(true)
  }, [provenance, mountProvenance])

  useEffect(() => {
    if (healthDrawerOpen && !mountHealth) setMountHealth(true)
  }, [healthDrawerOpen, mountHealth])

  useEffect(() => {
    if (customLabOpen && !mountLab) setMountLab(true)
  }, [customLabOpen, mountLab])

  useEffect(() => {
    if (alertDrawerOpen && !mountAlerts) setMountAlerts(true)
  }, [alertDrawerOpen, mountAlerts])

  const bootstrapQuery = useQuery({
    queryKey: ["watch", "bootstrap"],
    queryFn: watchApi.bootstrap,
    retry: (count, err) => !(err instanceof ApiError && err.status === 401) && count < 2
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

  const { connected, lastEventUtc } = useWatchStream(bootstrapQuery.isSuccess)

  if (bootstrapQuery.error instanceof ApiError && bootstrapQuery.error.status === 401) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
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
                  ? "Masuk terlebih dahulu dengan akun komunitas ΦARK untuk mengakses Institutional Macro & Flow Terminal."
                  : "Sign in with your ΦARK community account to access the Institutional Macro & Flow Terminal."}
              </p>
            </div>
            <Button variant="phi" size="lg" asChild>
              <a href={buildHubUrl("/auth/login")}>
                {locale === "id" ? "Login via ΦARK SSO" : "Sign in via ΦARK SSO"}
                <ArrowSquareOut size={15} />
              </a>
            </Button>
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
    verdict: a.verdict
  }))

  const isFlowPage = page.startsWith("flow_")
  const isEventsPage = page.startsWith("events_")
  const isDeskPage = page.startsWith("desk_")
  const isMacroPage =
    page === "macro_compass" ||
    page.startsWith("macro_") ||
    page.startsWith("liq_") ||
    page.startsWith("risk_")

  return (
    <TooltipProvider>
      <div className="flex min-h-screen w-full overflow-x-clip">
        <AppSidebar
          assets={impactAssets}
          sseConnected={connected}
          lastSyncUtc={latestSync}
          catalogCount={catalogQuery.data?.totalSeries}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <TopCommandBar sseConnected={connected} lastSyncUtc={latestSync} />

          <main className="mx-auto w-full max-w-[1520px] flex-1 p-3 sm:p-5">
            {bootstrapQuery.isPending ? (
              <WorkspaceLoadingFallback locale={locale} />
            ) : bootstrapQuery.isError ? (
              <Card className="mx-auto my-8 max-w-lg">
                <CardContent className="space-y-3 p-6 text-center">
                  <div className="text-sm font-semibold text-foreground">
                    {locale === "id" ? "Data makro belum dapat dimuat" : "Unable to load macro data"}
                  </div>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    {locale === "id"
                      ? "Koneksi ke layanan data sedang terganggu. Coba muat ulang dalam beberapa saat."
                      : "The data service is temporarily unreachable. Please retry in a moment."}
                  </p>
                  <div className="flex justify-center">
                    <Button size="sm" variant="phi" onClick={() => void bootstrapQuery.refetch()}>
                      {locale === "id" ? "Coba Lagi" : "Retry"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <WorkspaceErrorBoundary locale={locale} resetKey={page}>
                <Suspense fallback={<WorkspaceLoadingFallback locale={locale} />}>
                  <div key={page} className="ark-page-enter">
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
            )}
          </main>

          <footer className="mx-auto mt-4 flex w-full max-w-[1520px] flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-[11px] text-[var(--ink-muted)]">
            <span>
              ΦARK WATCH · Glass-Box Macro &amp; Institutional Flow Platform · EOD-First · Educational &amp; analytical tool only.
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

        {(commandOpen || mountCommand) && (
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
        {(glossaryKey || mountGlossary) && (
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
        {(provenance || mountProvenance) && (
          <WorkspaceErrorBoundary
            locale={locale}
            resetKey={`prov-${provenance ? `${provenance.kind}:${provenance.kind === "pillar" ? provenance.block : provenance.kind === "receipt" ? provenance.receipt.id : provenance.seriesId}` : ""}`}
            overlay
            onReset={closeProvenance}
          >
            <Suspense fallback={null}>
              <ProvenanceDrawer />
            </Suspense>
          </WorkspaceErrorBoundary>
        )}
        {(healthDrawerOpen || mountHealth) && (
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
        {(customLabOpen || mountLab) && (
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
        {(alertDrawerOpen || mountAlerts) && (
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
