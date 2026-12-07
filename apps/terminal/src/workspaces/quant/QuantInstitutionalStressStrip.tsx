import { ArrowRight, Database, ShieldWarning } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type {
  QuantInstitutionalStressBundle,
  QuantInstitutionalStressRegime
} from "@/lib/api"
import { formatNumber } from "@/lib/format"
import type { PageId } from "@/lib/navigation"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { humanizeQuantBadge } from "./quantUiHelpers"

interface QuantInstitutionalStressStripProps {
  readonly stress: QuantInstitutionalStressBundle | null | undefined
  readonly isId: boolean
  readonly onNavigatePage: (page: PageId) => void
}

const REGIME_SPECS: readonly {
  readonly key: keyof Pick<
    QuantInstitutionalStressBundle,
    | "repoPlumbingStress"
    | "volSurfaceRegime"
    | "basisTradeFragility"
    | "cryptoLeverageStress"
    | "physicalScarcity"
  >
  readonly labelId: string
  readonly labelEn: string
  readonly deskPage: PageId
  readonly seriesId: string
}[] = [
  {
    key: "repoPlumbingStress",
    labelId: "Repo Plumbing",
    labelEn: "Repo Plumbing",
    deskPage: "desk_plumbing",
    seriesId: "OFR:REPO_DVP_RATE"
  },
  {
    key: "volSurfaceRegime",
    labelId: "Permukaan Vol",
    labelEn: "Vol Surface",
    deskPage: "desk_plumbing",
    seriesId: "CBOE:VVIX"
  },
  {
    key: "basisTradeFragility",
    labelId: "Basis-Trade Fragility",
    labelEn: "Basis-Trade Fragility",
    deskPage: "desk_plumbing",
    seriesId: "COT:ZN_Z3Y"
  },
  {
    key: "cryptoLeverageStress",
    labelId: "Leverage Kripto",
    labelEn: "Crypto Leverage",
    deskPage: "desk_crypto_inst",
    seriesId: "DERIBIT:BTC_DVOL"
  },
  {
    key: "physicalScarcity",
    labelId: "Kelangkaan Fisik",
    labelEn: "Physical Scarcity",
    deskPage: "desk_commodities",
    seriesId: "COMEX:GC_REG_PCT"
  }
]

function stateBadgeVariant(
  entry: QuantInstitutionalStressRegime
): "profit" | "loss" | "warn" | "secondary" {
  const s = `${entry.severity ?? ""} ${entry.state ?? ""}`.toUpperCase()
  if (s.includes("CRITICAL") || s.includes("STRESS") || s.includes("SQUEEZE") || s.includes("CRISIS") || s.includes("PANIC")) {
    return "loss"
  }
  if (s.includes("ELEVATED") || s.includes("WATCH") || s.includes("TIGHT") || s.includes("FRAGILE") || s.includes("WARN")) {
    return "warn"
  }
  if (s.includes("CALM") || s.includes("NORMAL") || s.includes("BENIGN") || s.includes("AMPLE")) {
    return "profit"
  }
  return "secondary"
}

function compositeBadgeVariant(
  label: string
): "profit" | "loss" | "warn" | "phi" {
  const s = label.trim().toUpperCase()
  if (s.includes("CRITICAL") || s.includes("STRESS") || s.includes("CRISIS") || s.includes("PANIC")) {
    return "loss"
  }
  if (s.includes("ELEVATED") || s.includes("WATCH") || s.includes("FRAGILE") || s.includes("WARN")) {
    return "warn"
  }
  if (s.includes("NORMAL") || s.includes("CALM") || s.includes("BENIGN")) {
    return "profit"
  }
  return "phi"
}

export function QuantInstitutionalStressStrip({
  stress,
  isId,
  onNavigatePage
}: QuantInstitutionalStressStripProps) {
  const { openSeriesProvenance } = useTerminal()
  if (!stress) return null

  const cards = REGIME_SPECS.map((spec) => ({
    ...spec,
    entry: stress[spec.key] ?? null
  })).filter((c): c is (typeof REGIME_SPECS)[number] & { readonly entry: QuantInstitutionalStressRegime } =>
    Boolean(c.entry)
  )

  if (cards.length === 0) return null

  const compositeLabel = stress.compositeState ?? stress.overallState ?? null

  return (
    <Card className="xl:col-span-12">
      <CardHeader className="pb-2.5">
        <div className="space-y-0.5">
          <CardTitle className="flex flex-wrap items-center gap-2 text-sm">
            <ShieldWarning size={16} className="text-[var(--accent-phi)]" />
            <span>
              {isId
                ? "Diagnostik 5-Rezim Stres Institusi (Plumbing, Vol, Basis-Trade, Kripto & Fisik)"
                : "5-Regime Institutional Stress Diagnostics (Plumbing, Vol, Basis-Trade, Crypto & Physical)"}
            </span>
          </CardTitle>
          <CardDescription>
            {isId
              ? "Pemantauan gabungan tekanan pendanaan repo, konveksitas vol, crowding basis-trade UST, leverage kripto, dan kelangkaan stok fisik."
              : "Unified diagnostic read across Treasury repo funding, vol-surface convexity, UST basis-trade fragility, crypto leverage, and physical scarcity."}
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {compositeLabel && (
            <Badge variant={compositeBadgeVariant(compositeLabel)}>
              {humanizeQuantBadge(compositeLabel, isId)}
            </Badge>
          )}
          {stress.asOf && (
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
              {stress.asOf.slice(0, 10)}
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {cards.map((c) => {
            const metricEntries = Object.entries(c.entry.metrics ?? {})
              .filter(([, v]) => v !== null && v !== undefined)
              .slice(0, 2)
            return (
              <div
                key={c.key}
                className="flex min-w-0 max-w-full flex-col justify-between gap-2 overflow-hidden rounded-[6px] border border-border bg-secondary/35 p-3 text-left transition-colors hover:border-[var(--accent-phi)]"
              >
                <button
                  type="button"
                  onClick={() => openSeriesProvenance(c.seriesId)}
                  className="flex w-full min-w-0 cursor-pointer flex-col gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                >
                  <div className="flex min-w-0 max-w-full flex-wrap items-start justify-between gap-1.5">
                    <span className="font-mono-num min-w-0 text-[10px] font-semibold text-foreground uppercase">
                      {isId ? (c.entry.labelId ?? c.labelId) : (c.entry.labelEn ?? c.labelEn)}
                    </span>
                    <Badge
                      variant={stateBadgeVariant(c.entry)}
                      className="max-w-full shrink-0 truncate text-[9px]"
                    >
                      {humanizeQuantBadge(c.entry.state, isId)}
                    </Badge>
                  </div>

                  {typeof c.entry.score === "number" && Number.isFinite(c.entry.score) ? (
                    <div className="font-mono-num text-base font-semibold text-foreground">
                      {formatNumber(c.entry.score, 2)}
                    </div>
                  ) : metricEntries.length > 0 ? (
                    <div className="font-mono-num space-y-0.5 text-[11px] text-foreground">
                      {metricEntries.map(([k, v]) => (
                        <div key={k} className="flex items-center justify-between gap-1">
                          <span className="truncate text-[10px] text-[var(--ink-muted)]">{k}</span>
                          <span className="font-semibold">
                            {typeof v === "number" ? formatNumber(v, 2) : String(v)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  <div className="font-mono-num flex items-center gap-1 text-[9px] text-[var(--accent-phi)]">
                    <Database size={10} className="shrink-0" />
                    <span className="truncate">{c.seriesId}</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigatePage(c.deskPage)}
                  className="flex w-full cursor-pointer items-center justify-between gap-1 border-t border-border/60 pt-1.5 text-left text-[10px] text-[var(--ink-secondary)] transition-colors hover:text-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                >
                  <span className="line-clamp-2">
                    {isId
                      ? (c.entry.summaryId ?? c.entry.summaryEn ?? "Buka Meja Institusi")
                      : (c.entry.summaryEn ?? c.entry.summaryId ?? "Open Institutional Desk")}
                  </span>
                  <ArrowRight size={11} className="shrink-0 text-[var(--accent-phi)]" />
                </button>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
