import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowSquareOut, Info } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatTimestamp } from "@/lib/format"
import { buildWikiUrl } from "@/lib/navigation"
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

export function QuantMatrixWorkspace() {
  const { locale, timezone, theme, uiMode } = useTerminal()
  const isId = locale === "id"

  const [selectedPair, setSelectedPair] = useState<{
    readonly seriesA: string
    readonly seriesB: string
  }>({ seriesA: "DXY", seriesB: "XAUUSD" })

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
              ? "Pantau pergeseran korelasi antar pasar, barometer kerapuhan sistemik, arus penularan 8 hub makro, dan uji stres portofolio multi-aset."
              : "Monitor cross-asset correlation regime breaks, systemic fragility gauges, 8-hub directional spillover, and multi-asset portfolio macro stress tests."}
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
                ? "Mulai dari 4 kartu risiko sistemik di atas: Rasio Absorpsi tinggi berarti banyak aset bergerak serempak sehingga diversifikasi melemah. Klik sel mana saja pada Heatmap Korelasi 14×14 untuk mengecek aset mana yang memimpin di Inspektor Lead-Lag, lalu gunakan Panel CRO dan Lab What-If di bawah untuk mengukur risiko portofolio sebelum masuk posisi."
                : "Start with the 4 systemic risk cards above: high Absorption Ratio means markets are moving tightly together and diversification is thinner. Click any cell in the 14×14 Correlation Heatmap to test timing in the Lead-Lag Inspector, then use the CRO Panel and What-If Lab below to size portfolio risk before entering a trade."}
            </p>
          </div>
        </div>
      )}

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
              ? "Gagal memuat matriks korelasi & indikator sistemik."
              : "Unable to load cross-asset correlation & systemic gauges."}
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
        </>
      )}

      <QuantCroPortfolioCockpit isId={isId} />

      <QuantPortfolioStressCard isId={isId} corrData={corrData} />
    </div>
  )
}
