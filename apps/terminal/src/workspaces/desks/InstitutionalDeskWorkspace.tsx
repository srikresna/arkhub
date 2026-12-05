import { useQuery } from "@tanstack/react-query"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { DeskHeaderBar, type DeskPageId } from "./DeskHeaderBar"
import { DeskPlumbingPage } from "./DeskPlumbingPage"
import { DeskGlobalFxPage } from "./DeskGlobalFxPage"
import { DeskCryptoInstPage } from "./DeskCryptoInstPage"
import { DeskCommoditiesPage } from "./DeskCommoditiesPage"

function resolveDeskPage(page: string): DeskPageId {
  if (
    page === "desk_plumbing" ||
    page === "desk_global_fx" ||
    page === "desk_crypto_inst" ||
    page === "desk_commodities"
  ) {
    return page
  }
  return "desk_plumbing"
}

export function InstitutionalDeskWorkspace() {
  const { page, locale } = useTerminal()
  const isId = locale === "id"
  const deskPage = resolveDeskPage(page)

  const macroQuery = useQuery({
    queryKey: ["watch", "macro"],
    queryFn: watchApi.macro
  })

  const deepBundles = macroQuery.data?.deepBundles ?? null
  const asOfUtc = macroQuery.data?.asOfUtc ?? null

  return (
    <div className="space-y-4">
      <DeskHeaderBar deskPage={deskPage} asOfUtc={asOfUtc} />

      {macroQuery.isPending ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-6">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
          <Skeleton className="h-80 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : macroQuery.isError ? (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/25 p-5 text-xs">
          <div className="space-y-1">
            <div className="font-semibold text-[var(--semantic-loss)]">
              {isId ? "Gagal memuat data Meja Institusi" : "Failed to load Institutional Desk data"}
            </div>
            <div className="text-[var(--ink-secondary)]">
              {isId ? "Periksa koneksi API lalu coba muat ulang." : "Check terminal API connectivity and retry."}
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => void macroQuery.refetch()}>
            {isId ? "Coba lagi" : "Retry"}
          </Button>
        </Card>
      ) : (
        <>
          {deskPage === "desk_plumbing" && (
            <DeskPlumbingPage isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} />
          )}
          {deskPage === "desk_global_fx" && (
            <DeskGlobalFxPage isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} />
          )}
          {deskPage === "desk_crypto_inst" && (
            <DeskCryptoInstPage isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} />
          )}
          {deskPage === "desk_commodities" && (
            <DeskCommoditiesPage isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} />
          )}
        </>
      )}
    </div>
  )
}
