import { useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowSquareOut, LockKey } from "@phosphor-icons/react"
import { TerminalProvider, useTerminal } from "@/context/TerminalContext"
import { ApiError, watchApi } from "@/lib/api"
import { useWatchStream } from "@/hooks/useWatchStream"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { BlurFade } from "@/components/magicui/blur-fade"
import { TopCommandBar } from "@/components/TopCommandBar"
import { CommandPalette } from "@/components/CommandPalette"
import { GlossaryModal } from "@/components/funnel/GlossaryModal"
import { ProvenanceDrawer } from "@/components/funnel/ProvenanceDrawer"
import { ImpactWorkspace } from "@/workspaces/ImpactWorkspace"
import { MacroWorkspace } from "@/workspaces/MacroWorkspace"
import { FlowWorkspace } from "@/workspaces/FlowWorkspace"
import { IntelWorkspace } from "@/workspaces/IntelWorkspace"
import { ResearchWorkspace } from "@/workspaces/ResearchWorkspace"
import { AuditWorkspace } from "@/workspaces/AuditWorkspace"

function TerminalShell() {
  const { workspace, syncFromPreferences, locale } = useTerminal()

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
          <BlurFade key={workspace}>
            {workspace === "IMPACT" && <ImpactWorkspace />}
            {workspace === "MACRO" && <MacroWorkspace />}
            {workspace === "FLOW" && <FlowWorkspace />}
            {workspace === "INTEL" && <IntelWorkspace />}
            {workspace === "RESEARCH" && <ResearchWorkspace />}
            {workspace === "AUDIT" && <AuditWorkspace />}
          </BlurFade>
        </main>

        <footer className="mx-auto mt-6 max-w-[1680px] border-t border-border px-4 py-4 text-[11px] text-[var(--ink-muted)]">
          ΦARK WATCH · Glass-Box Macro &amp; Institutional Flow Intelligence · EOD-First · Educational &amp; analytical tool only, not financial advice.
        </footer>

        <CommandPalette assets={impactAssets} />
        <GlossaryModal />
        <ProvenanceDrawer />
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
