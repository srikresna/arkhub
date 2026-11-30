import { useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowSquareOut, LockKey } from "@phosphor-icons/react"
import { TerminalProvider, useTerminal } from "@/context/TerminalContext"
import { ApiError, watchApi } from "@/lib/api"
import { useWatchStream } from "@/hooks/useWatchStream"
import { TopCommandBar } from "@/components/TopCommandBar"
import { CommandPalette } from "@/components/CommandPalette"
import { GlossaryModal } from "@/components/funnel/GlossaryModal"
import { ProvenanceDrawer } from "@/components/funnel/ProvenanceDrawer"
import { DeskWorkspace } from "@/workspaces/DeskWorkspace"
import { MacroWorkspace } from "@/workspaces/MacroWorkspace"
import { FlowWorkspace } from "@/workspaces/FlowWorkspace"
import { IntelWorkspace } from "@/workspaces/IntelWorkspace"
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
        <div className="hairline-panel w-full max-w-md space-y-4 p-6 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-[6px]" style={{ background: "var(--accent-phi-soft)", color: "var(--accent-phi)" }}>
            <LockKey size={20} />
          </div>
          <div>
            <div className="font-display text-2xl font-semibold" style={{ color: "var(--accent-phi)" }}>
              ΦARK WATCH
            </div>
            <p className="mt-1 text-sm" style={{ color: "var(--ink-secondary)" }}>
              {locale === "id"
                ? "Masuk terlebih dahulu dengan akun komunitas ΦARK untuk mengakses Institutional Quant Terminal."
                : "Sign in with your ΦARK community account to access the Institutional Quant Terminal."}
            </p>
          </div>
          <a
            href="https://ark.srikresna.tech/auth/login"
            className="inline-flex items-center justify-center gap-1.5 rounded-[4px] px-4 py-2 text-sm font-semibold"
            style={{ background: "var(--accent-phi)", color: "#0a0a0b" }}
          >
            {locale === "id" ? "Login via ΦARK SSO" : "Sign in via ΦARK SSO"}
            <ArrowSquareOut size={15} />
          </a>
        </div>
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

  const availableSymbols = bootstrapQuery.data?.availableSymbols ?? []

  return (
    <div className="min-h-screen">
      <TopCommandBar
        regimeScore={regimePayload?.regime?.value ?? null}
        regimeState={regimePayload?.regime?.state ?? null}
        sseConnected={connected}
        lastSyncUtc={latestSync}
      />

      <main className="mx-auto max-w-[1680px] p-4">
        {workspace === "DESK" && <DeskWorkspace availableSymbols={availableSymbols} />}
        {workspace === "MACRO" && <MacroWorkspace />}
        {workspace === "FLOW" && <FlowWorkspace />}
        {workspace === "INTEL" && <IntelWorkspace />}
        {workspace === "AUDIT" && <AuditWorkspace />}
      </main>

      <footer
        className="mx-auto mt-6 max-w-[1680px] px-4 py-4 text-[11px]"
        style={{ borderTop: "1px solid var(--border-subtle)", color: "var(--ink-muted)" }}
      >
        ΦARK WATCH · Glass-Box Quantitative Intelligence · Educational &amp; analytical tool only, not financial advice.
      </footer>

      <CommandPalette symbols={availableSymbols} />
      <GlossaryModal />
      <ProvenanceDrawer />
    </div>
  )
}

export function App() {
  return (
    <TerminalProvider>
      <TerminalShell />
    </TerminalProvider>
  )
}
