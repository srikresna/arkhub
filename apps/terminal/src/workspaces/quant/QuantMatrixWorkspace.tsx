import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowSquareOut, Info } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatTimestamp } from "@/lib/format"
import { buildWikiUrl } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { useCrmSync } from "@/components/CrmBridgeActions"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { QuantCorrelationHeatmap } from "./QuantCorrelationHeatmap"
import { QuantDiagnostics2025Section } from "./QuantDiagnostics2025Section"
import { QuantLeadLagInspector } from "./QuantLeadLagInspector"
import { QuantMacroBetaSpillover } from "./QuantMacroBetaSpillover"
import { QuantCroPortfolioCockpit } from "./QuantCroPortfolioCockpit"
import { QuantPortfolioStressCard } from "./QuantPortfolioStressCard"
import { QuantSystemicRiskCards } from "./QuantSystemicRiskCards"
import { QuantHarCjmCard } from "./QuantHarCjmCard"

export type QuantMatrixTabId = "cro" | "correlation" | "systemic"

export const QUANT_MATRIX_TABS: readonly {
  readonly id: QuantMatrixTabId
  readonly labelId: string
  readonly labelEn: string
}[] = [
  { id: "cro", labelId: "CRO Portofolio & Stres", labelEn: "CRO Portfolio & Stress" },
  { id: "correlation", labelId: "Korelasi & Lead-Lag", labelEn: "Correlation & Lead-Lag" },
  { id: "systemic", labelId: "Sistemik & Diagnostik", labelEn: "Systemic & Diagnostics" }
]

export function resolveDefaultQuantMatrixTab(openTradeCount: number): QuantMatrixTabId {
  return openTradeCount > 0 ? "cro" : "correlation"
}

export function QuantMatrixWorkspace() {
  const { locale, timezone, theme, uiMode } = useTerminal()
  const isId = locale === "id"
  const { openTrades } = useCrmSync()

  const [tabOverride, setTabOverride] = useState<QuantMatrixTabId | null>(null)
  const [selectedPair, setSelectedPair] = useState<{
    readonly seriesA: string
    readonly seriesB: string
  }>({ seriesA: "DXY", seriesB: "XAUUSD" })

  const activeTab: QuantMatrixTabId = tabOverride ?? resolveDefaultQuantMatrixTab(openTrades.length)

  const corrQuery = useQuery({
    queryKey: ["watch", "quant", "correlation"],
    queryFn: watchApi.quantCorrelation,
    staleTime: 60_000
  })

  const workbenchQuery = useQuery({
    queryKey: ["watch", "quant", "workbench"],
    queryFn: watchApi.quantWorkbench,
    staleTime: 120_000
  })

  const corrData = corrQuery.data
  const bsadfData = corrData?.bsadf ?? workbenchQuery.data?.diagnostics2025?.bsadf ?? null
  const fxHedgeData =
    corrData?.fxHedgeRebalancing ?? workbenchQuery.data?.diagnostics2025?.fxHedgeRebalancing ?? null
  const sovereignGbondData =
    corrData?.sovereignGbond ?? workbenchQuery.data?.diagnostics2025?.sovereignGbond ?? null
  const institutionalStressData =
    corrData?.institutionalStress ?? workbenchQuery.data?.diagnostics2025?.institutionalStress ?? null

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-foreground sm:text-lg">
              {isId
                ? "Matriks Lintas Aset, Risiko Sistemik & Lab Portofolio"
                : "Cross-Asset Matrix, Systemic Risk & Portfolio Lab"}
            </h2>
            <Badge variant="phi">14×14</Badge>
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            {isId
              ? "Pantau risiko portofolio CRO, pergeseran korelasi antar pasar, arus penularan 8 hub makro, dan barometer kerapuhan sistemik."
              : "Monitor CRO portfolio risk, cross-asset correlation regime breaks, 8-hub directional spillover, and systemic fragility diagnostics."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {corrData?.computedAtUtc && (
            <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
              {isId ? "Per" : "As of"} {corrData.asOf ?? formatTimestamp(corrData.computedAtUtc, timezone)}
            </span>
          )}
          <a
            href={buildWikiUrl("/quant/cross-asset-systemic/", locale)}
            target="_blank"
            rel="noreferrer"
            className="font-mono-num inline-flex items-center gap-1 rounded-[4px] border border-border bg-secondary/45 px-2.5 py-1 text-[11px] font-medium text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)]"
          >
            <span>{isId ? "Pelajari di Wiki" : "Learn Methodology"}</span>
            <ArrowSquareOut size={12} aria-hidden="true" />
          </a>
        </div>
      </div>

      {uiMode === "beginner" && (
        <div className="flex items-start gap-2.5 rounded-[6px] border border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/35 px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
          <Info size={16} className="mt-0.5 shrink-0 text-[var(--accent-phi)]" />
          <div className="space-y-0.5">
            <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
              {isId ? "Panduan Mode Pemula · Matriks Lintas Aset" : "Beginner Guide · Cross-Asset Matrix"}
            </div>
            <p>
              {isId
                ? "Gunakan 3 tab di bawah: tab CRO Portofolio & Stres mengukur eksposur posisi aktif, tab Korelasi & Lead-Lag menampilkan hubungan antar aset 14×14, dan tab Sistemik & Diagnostik memantau kerapuhan pasar."
                : "Use the 3 tabs below: CRO Portfolio & Stress measures active book exposure, Correlation & Lead-Lag maps 14×14 cross-asset linkages, and Systemic & Diagnostics tracks market fragility."}
            </p>
          </div>
        </div>
      )}

      <div className="overflow-x-auto pb-1">
        <div
          role="tablist"
          aria-label={isId ? "Tab Matriks Kuantitatif" : "Quant Matrix Tabs"}
          className="inline-flex min-w-full gap-1.5 rounded-[6px] border border-border bg-secondary/40 p-1 sm:min-w-0"
        >
          {QUANT_MATRIX_TABS.map((tab) => {
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setTabOverride(tab.id)}
                className={cn(
                  "font-mono-num inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[4px] border px-3 text-[11px] font-semibold transition-colors",
                  active
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)] shadow-xs"
                    : "border-transparent bg-transparent text-[var(--ink-secondary)] hover:bg-card hover:text-foreground"
                )}
              >
                <span>{isId ? tab.labelId : tab.labelEn}</span>
                {tab.id === "cro" && openTrades.length > 0 && (
                  <Badge variant="phi" className="text-[9px]">
                    {openTrades.length}
                  </Badge>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {activeTab === "cro" && (
        <div className="space-y-5">
          <QuantCroPortfolioCockpit isId={isId} />
          <QuantPortfolioStressCard isId={isId} corrData={corrData} />
        </div>
      )}

      {activeTab === "correlation" && (
        corrQuery.isPending ? (
          <div className="grid gap-3 md:grid-cols-2">
            <Skeleton className="h-72 w-full" />
            <Skeleton className="h-72 w-full" />
          </div>
        ) : corrQuery.isError || !corrData ? (
          <Card>
            <CardContent className="p-6 text-center text-xs text-[var(--semantic-loss)]">
              {isId
                ? "Gagal memuat matriks korelasi & lead-lag lintas aset."
                : "Unable to load cross-asset correlation & lead-lag matrix."}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-5">
            <QuantCorrelationHeatmap
              corrData={corrData}
              selectedPair={selectedPair}
              theme={theme}
              isId={isId}
              onSelectPair={setSelectedPair}
            />

            <QuantLeadLagInspector
              seriesA={selectedPair.seriesA}
              seriesB={selectedPair.seriesB}
              onChangeSeriesA={(id) =>
                setSelectedPair((prev) => ({ ...prev, seriesA: id }))
              }
              onChangeSeriesB={(id) =>
                setSelectedPair((prev) => ({ ...prev, seriesB: id }))
              }
              onSwap={() =>
                setSelectedPair((prev) => ({
                  seriesA: prev.seriesB,
                  seriesB: prev.seriesA
                }))
              }
            />

            <QuantMacroBetaSpillover
              corrData={corrData}
              selectedPair={selectedPair}
              theme={theme}
              isId={isId}
              onSelectPair={setSelectedPair}
            />
          </div>
        )
      )}

      {activeTab === "systemic" && (
        <div className="space-y-5">
          {corrQuery.isPending ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <Skeleton className="h-36 w-full" />
              <Skeleton className="h-36 w-full" />
              <Skeleton className="h-36 w-full" />
              <Skeleton className="h-36 w-full" />
            </div>
          ) : corrQuery.isError || !corrData ? (
            <Card>
              <CardContent className="p-6 text-center text-xs text-[var(--semantic-loss)]">
                {isId
                  ? "Gagal memuat indikator risiko sistemik & diagnostik."
                  : "Unable to load systemic risk & diagnostics gauges."}
              </CardContent>
            </Card>
          ) : (
            <>
              <QuantSystemicRiskCards corrData={corrData} isId={isId} />

              <QuantDiagnostics2025Section
                bsadf={bsadfData}
                bsadfSource={corrData.goldSafeHavenParadox?.bsadfSource}
                fxHedgeRebalancing={fxHedgeData}
                sovereignGbond={sovereignGbondData}
                institutionalStress={institutionalStressData}
              />
            </>
          )}

          <QuantHarCjmCard />
        </div>
      )}
    </div>
  )
}
