import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowSquareOut, LockKey } from "@phosphor-icons/react"
import { TerminalProvider, useTerminal, type LocaleCode } from "@/context/TerminalContext"
import { ApiError, watchApi } from "@/lib/api"
import { useWatchStream } from "@/hooks/useWatchStream"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { BlurFade } from "@/components/magicui/blur-fade"
import { TopCommandBar } from "@/components/TopCommandBar"

interface WorkspaceErrorBoundaryProps {
  readonly locale: LocaleCode
  readonly resetKey: string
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

  override componentDidUpdate(prevProps: WorkspaceErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false })
    }
  }

  override render() {
    if (this.state.hasError) {
      const isId = this.props.locale === "id"
      return (
        <Card className="mx-auto my-8 max-w-lg">
          <CardContent className="space-y-3 p-6 text-center">
            <div className="text-sm font-semibold text-foreground">
              {isId ? "Gagal memuat modul workspace" : "Failed to load workspace module"}
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              {isId
                ? "Versi terbaru terminal mungkin baru saja dirilis atau koneksi sempat terputus. Muat ulang halaman untuk mengambil aset terbaru."
                : "A newer terminal build may have been deployed or the network dropped. Reload to fetch the latest bundle."}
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
const ResearchWorkspace = lazy(() =>
  import("@/workspaces/ResearchWorkspace").then((m) => ({ default: m.ResearchWorkspace }))
)
const AuditWorkspace = lazy(() =>
  import("@/workspaces/AuditWorkspace").then((m) => ({ default: m.AuditWorkspace }))
)

function WorkspaceLoadingFallback({ locale }: { readonly locale: LocaleCode }) {
  return (
    <div className="space-y-3 py-2" aria-busy="true">
      <div className="h-10 w-64 animate-pulse rounded-[6px] bg-secondary/70" />
      <div className="grid gap-3 md:grid-cols-3">
        <div className="h-32 animate-pulse rounded-[6px] border border-border bg-card/60" />
        <div className="h-32 animate-pulse rounded-[6px] border border-border bg-card/60" />
        <div className="h-32 animate-pulse rounded-[6px] border border-border bg-card/60" />
      </div>
      <div className="text-[11px] text-[var(--ink-muted)]">
        {locale === "id" ? "Memuat modul workspace..." : "Loading workspace module..."}
      </div>
    </div>
  )
}

function TerminalShell() {
  const { workspace, syncFromPreferences, locale, commandOpen, glossaryKey, provenance } =
    useTerminal()
  const [mountCommand, setMountCommand] = useState(false)
  const [mountGlossary, setMountGlossary] = useState(false)
  const [mountProvenance, setMountProvenance] = useState(false)

  useEffect(() => {
    if (commandOpen && !mountCommand) setMountCommand(true)
  }, [commandOpen, mountCommand])

  useEffect(() => {
    if (glossaryKey && !mountGlossary) setMountGlossary(true)
  }, [glossaryKey, mountGlossary])

  useEffect(() => {
    if (provenance && !mountProvenance) setMountProvenance(true)
  }, [provenance, mountProvenance])

  const bootstrapQuery = useQuery({
    queryKey: ["watch", "bootstrap"],
    queryFn: watchApi.bootstrap,
    retry: (count, err) => !(err instanceof ApiError && err.status === 401) && count < 2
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
            <div>
              <div className="font-display text-2xl font-semibold text-[var(--accent-phi)]">
                ΦARK WATCH
              </div>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                {locale === "id"
                  ? "Masuk terlebih dahulu dengan akun komunitas ΦARK untuk mengakses Institutional Macro & Flow Terminal."
                  : "Sign in with your ΦARK community account to access the Institutional Macro & Flow Terminal."}
              </p>
            </div>
            <Button variant="phi" size="lg" asChild>
              <a href="https://ark.srikresna.tech/auth/login">
                {locale === "id" ? "Login via ΦARK SSO" : "Sign in via ΦARK SSO"}
                <ArrowSquareOut size={15} />
              </a>
            </Button>
          </CardContent>
        </Card>
      </main>
    )
  }

  const regimePayload = (bootstrapQuery.data?.regime ?? null) as {
    readonly regime?: { readonly value?: number; readonly state?: string }
  } | null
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

  return (
    <TooltipProvider>
      <div className="min-h-screen">
        <TopCommandBar
          regimeScore={regimePayload?.regime?.value ?? null}
          regimeState={regimePayload?.regime?.state ?? null}
          sseConnected={connected}
          lastSyncUtc={latestSync}
        />

        <main className="mx-auto max-w-[1680px] p-3 sm:p-4">
          {bootstrapQuery.isPending ? (
            <WorkspaceLoadingFallback locale={locale} />
          ) : (
            <WorkspaceErrorBoundary locale={locale} resetKey={workspace}>
              <Suspense fallback={<WorkspaceLoadingFallback locale={locale} />}>
                <BlurFade key={workspace}>
                  {workspace === "IMPACT" && <ImpactWorkspace />}
                  {workspace === "MACRO" && <MacroWorkspace />}
                  {workspace === "FLOW" && <FlowWorkspace />}
                  {workspace === "INTEL" && <IntelWorkspace />}
                  {workspace === "RESEARCH" && <ResearchWorkspace />}
                  {workspace === "AUDIT" && <AuditWorkspace />}
                </BlurFade>
              </Suspense>
            </WorkspaceErrorBoundary>
          )}
        </main>

        <footer className="mx-auto mt-6 max-w-[1680px] border-t border-border px-4 py-4 text-[11px] text-[var(--ink-muted)]">
          ΦARK WATCH · Glass-Box Macro &amp; Institutional Flow Intelligence · EOD-First · Educational &amp; analytical tool only, not financial advice.
        </footer>

        {(commandOpen || mountCommand) && (
          <Suspense fallback={null}>
            <CommandPalette assets={impactAssets} />
          </Suspense>
        )}
        {(glossaryKey || mountGlossary) && (
          <Suspense fallback={null}>
            <GlossaryModal />
          </Suspense>
        )}
        {(provenance || mountProvenance) && (
          <Suspense fallback={null}>
            <ProvenanceDrawer />
          </Suspense>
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
