import {
  ArrowRight,
  GitBranch,
  Minus,
  TrendDown,
  TrendUp
} from "@phosphor-icons/react"
import type { RecomputedAssetImpact } from "@phark/shared"
import type { LocaleCode } from "@/context/TerminalContext"
import type { AssetImpactItem, WatchDataDisclosures } from "@/lib/api"
import { buildAssetImpactReceipt } from "@/lib/auditReceipts"
import { buildWikiUrl, findNavItem, type PageId } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { AuditExportMenu, AuditMathButton } from "@/components/AuditExportMenu"
import { CollapsibleDeepDive } from "@/components/CollapsibleDeepDive"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { formatFxEmpiricalStatus } from "./FxRiskOverlayCard"
import {
  buildHyOas3yTooltip,
  humanizeImpactText,
  humanizeImpactToken,
  isCreditOasDriver,
  resolveDriverPage
} from "./impactHelpers"

type RecomputedDriver = RecomputedAssetImpact["drivers"][number]

function HyOas3yWindowPill({ tooltip }: { readonly tooltip: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          tabIndex={0}
          aria-label="3Y Window disclosure"
          className="font-mono-num inline-flex cursor-help items-center rounded-[3px] border border-[var(--semantic-warn)]/40 bg-[var(--semantic-warn-soft)]/50 px-1.5 py-0.5 text-[9px] font-medium text-[var(--semantic-warn)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
        >
          3Y Window
        </button>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  )
}

interface ImpactDriverCardProps {
  readonly driver: RecomputedDriver
  readonly polarity: "positive" | "negative"
  readonly isId: boolean
  readonly isQuant: boolean
  readonly hyOasTooltip: string
  readonly onToggleDisabled: (driverId: string) => void
  readonly onSetWeight: (driverId: string, weight: number, baseWeight: number) => void
  readonly onOpenSeriesProvenance: (seriesId: string) => void
  readonly onNavigatePage: (page: PageId) => void
}

function ImpactDriverCard({
  driver,
  polarity,
  isId,
  isQuant,
  hyOasTooltip,
  onToggleDisabled,
  onSetWeight,
  onOpenSeriesProvenance,
  onNavigatePage
}: ImpactDriverCardProps) {
  const targetPage = resolveDriverPage(driver.linkWorkspace, driver.linkSeries, driver.domain)
  const sliderMax = Math.max(30, driver.baseWeight * 2)
  const showHyOasPill = isCreditOasDriver(driver)
  const isPos = polarity === "positive"

  return (
    <div
      className={cn(
        "space-y-1.5 rounded-[5px] border p-2.5 text-xs",
        isPos
          ? "border-[var(--semantic-profit)]/25 bg-[var(--semantic-profit-soft)]/50"
          : "border-[var(--semantic-loss)]/25 bg-[var(--semantic-loss-soft)]/50"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="font-semibold text-foreground">{driver.label}</span>
          {showHyOasPill && <HyOas3yWindowPill tooltip={hyOasTooltip} />}
          {driver.calibrationStatus && (
            <Badge
              variant={
                driver.calibrationStatus.trim().toUpperCase() === "CALIBRATED_RQ09_V2" ||
                driver.calibrationStatus.trim().toUpperCase() === "CALIBRATED_CORE"
                  ? "profit"
                  : "outline"
              }
              className="font-mono-num text-[9px]"
            >
              {formatFxEmpiricalStatus(driver.calibrationStatus, isId)}
            </Badge>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Badge variant={isPos ? "profit" : "loss"}>{humanizeImpactToken(driver.domain)}</Badge>
          {isQuant && (
            <Switch
              checked={!driver.disabled}
              onCheckedChange={() => onToggleDisabled(driver.id)}
              aria-label={`Toggle ${driver.label}`}
            />
          )}
        </div>
      </div>
      <div
        className={cn(
          "font-mono-num text-[11px]",
          isPos ? "text-[var(--semantic-profit)]" : "text-[var(--semantic-loss)]"
        )}
      >
        {humanizeImpactText(driver.reading)}
      </div>
      <p className="text-[11px] text-[var(--ink-secondary)]">
        {isId ? driver.reasonId : driver.reasonEn}
      </p>
      {isQuant && (
        <div className="flex items-center gap-2 pt-0.5">
          <span className="font-mono-num w-14 shrink-0 text-[10px] text-[var(--ink-muted)]">
            w: {driver.effectiveWeight}
          </span>
          <input
            type="range"
            min={0}
            max={sliderMax}
            step={1}
            disabled={driver.disabled}
            value={driver.effectiveWeight}
            onChange={(e) => onSetWeight(driver.id, Number(e.target.value), driver.baseWeight)}
            aria-label={`${driver.label} weight`}
            className="h-1.5 w-full accent-[var(--accent-phi)] disabled:opacity-40"
          />
        </div>
      )}
      <div className="flex items-center gap-1.5 pt-0.5">
        {driver.linkSeries && (
          <Button
            variant="outline"
            size="xs"
            onClick={() => onOpenSeriesProvenance(driver.linkSeries!)}
          >
            <GitBranch size={11} aria-hidden="true" />
            {isId ? "Audit Data" : "Data Audit"}
          </Button>
        )}
        {targetPage && (
          <Button variant="ghost" size="xs" onClick={() => onNavigatePage(targetPage)}>
            {isId ? findNavItem(targetPage).labelId : findNavItem(targetPage).labelEn}
            <ArrowRight size={11} />
          </Button>
        )}
      </div>
    </div>
  )
}

interface ImpactDriversSectionProps {
  readonly symbol: string
  readonly asset?: AssetImpactItem
  readonly locale: LocaleCode
  readonly isId: boolean
  readonly uiMode: string
  readonly drivers: readonly RecomputedDriver[]
  readonly posDrivers: readonly RecomputedDriver[]
  readonly negDrivers: readonly RecomputedDriver[]
  readonly neutralOrOffDrivers: readonly RecomputedDriver[]
  readonly disclosures?: WatchDataDisclosures | null
  readonly onToggleDisabled: (driverId: string) => void
  readonly onSetWeight: (driverId: string, weight: number, baseWeight: number) => void
  readonly onOpenSeriesProvenance: (seriesId: string) => void
  readonly onNavigatePage: (page: PageId) => void
}

export function ImpactDriversSection({
  symbol,
  asset,
  locale,
  isId,
  uiMode,
  drivers,
  posDrivers,
  negDrivers,
  neutralOrOffDrivers,
  disclosures,
  onToggleDisabled,
  onSetWeight,
  onOpenSeriesProvenance,
  onNavigatePage
}: ImpactDriversSectionProps) {
  const isQuant = uiMode === "quant"
  const hyOasTooltip = buildHyOas3yTooltip(isId, disclosures?.d032HyOas3yWindow)

  return (
    <CollapsibleDeepDive
      key={`drivers-${symbol}-${uiMode}`}
        title={
          isQuant
            ? isId
              ? `Rincian Driver Makro & Flow (${drivers.length} Faktor · Toggle Simulasi)`
              : `Macro & Flow Driver Breakdown (${drivers.length} Factors · Simulation Toggles)`
            : isId
              ? `Rincian Driver Makro & Flow (${drivers.length} Faktor)`
              : `Macro & Flow Driver Breakdown (${drivers.length} Factors)`
        }
        badge={`▲${posDrivers.length} · ▼${negDrivers.length}`}
        wikiHref={buildWikiUrl("/models/impact-matrix/", locale)}
        isId={isId}
        defaultOpen={isQuant}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {asset && (
              <AuditMathButton
                receipt={buildAssetImpactReceipt(asset, asset.price_eod?.as_of ?? "—")}
              />
            )}
            <AuditExportMenu
              title={`${symbol} IMPACT Drivers`}
              formula="IMPACT = round((sum(impact_i * weight_i) / sum(weight_i)) * 100)"
              csvFilename={`arkwatch-impact-${symbol.toLowerCase()}.csv`}
              csvHeaders={["symbol", "domain", "driver", "reading", "impact", "base_weight", "effective_weight", "disabled", "series_id"]}
              csvRows={drivers.map((d) => [
                symbol,
                d.domain,
                d.label,
                d.reading,
                d.impact,
                d.baseWeight,
                d.effectiveWeight,
                d.disabled ? "1" : "0",
                d.linkSeries ?? ""
              ])}
              seriesIds={drivers.map((d) => d.linkSeries).filter((s): s is string => Boolean(s))}
            />
          </div>
          {posDrivers.length > 0 && negDrivers.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="space-y-2">
                <div className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold text-[var(--semantic-profit)] uppercase">
                  <TrendUp size={14} />
                  <span>
                    {isId ? "Tailwinds (Positif)" : "Tailwinds (Positive)"} ({posDrivers.length})
                  </span>
                </div>
                {posDrivers.map((d) => (
                  <ImpactDriverCard
                    key={d.id}
                    driver={d}
                    polarity="positive"
                    isId={isId}
                    isQuant={isQuant}
                    hyOasTooltip={hyOasTooltip}
                    onToggleDisabled={onToggleDisabled}
                    onSetWeight={onSetWeight}
                    onOpenSeriesProvenance={onOpenSeriesProvenance}
                    onNavigatePage={onNavigatePage}
                  />
                ))}
              </div>

              <div className="space-y-2">
                <div className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold text-[var(--semantic-loss)] uppercase">
                  <TrendDown size={14} />
                  <span>
                    {isId ? "Headwinds (Negatif)" : "Headwinds (Negative)"} ({negDrivers.length})
                  </span>
                </div>
                {negDrivers.map((d) => (
                  <ImpactDriverCard
                    key={d.id}
                    driver={d}
                    polarity="negative"
                    isId={isId}
                    isQuant={isQuant}
                    hyOasTooltip={hyOasTooltip}
                    onToggleDisabled={onToggleDisabled}
                    onSetWeight={onSetWeight}
                    onOpenSeriesProvenance={onOpenSeriesProvenance}
                    onNavigatePage={onNavigatePage}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {posDrivers.length === 0 && (
                <div className="font-mono-num flex items-center gap-1.5 rounded-[5px] border border-border/70 bg-secondary/35 px-3 py-2 text-[11px] text-[var(--ink-muted)]">
                  <TrendUp size={13} className="text-[var(--semantic-profit)] opacity-70" />
                  <span>
                    {isId
                      ? "Tailwinds (0) · Tidak ada driver positif aktif saat ini"
                      : "Tailwinds (0) · No active positive drivers"}
                  </span>
                </div>
              )}
              {posDrivers.length > 0 && (
                <div className="space-y-2">
                  <div className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold text-[var(--semantic-profit)] uppercase">
                    <TrendUp size={14} />
                    <span>
                      {isId ? "Tailwinds (Positif)" : "Tailwinds (Positive)"} ({posDrivers.length})
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    {posDrivers.map((d) => (
                      <ImpactDriverCard
                        key={d.id}
                        driver={d}
                        polarity="positive"
                        isId={isId}
                        isQuant={isQuant}
                        hyOasTooltip={hyOasTooltip}
                        onToggleDisabled={onToggleDisabled}
                        onSetWeight={onSetWeight}
                        onOpenSeriesProvenance={onOpenSeriesProvenance}
                        onNavigatePage={onNavigatePage}
                      />
                    ))}
                  </div>
                </div>
              )}
              {negDrivers.length === 0 && (
                <div className="font-mono-num flex items-center gap-1.5 rounded-[5px] border border-border/70 bg-secondary/35 px-3 py-2 text-[11px] text-[var(--ink-muted)]">
                  <TrendDown size={13} className="text-[var(--semantic-loss)] opacity-70" />
                  <span>
                    {isId
                      ? "Headwinds (0) · Tidak ada driver negatif aktif saat ini"
                      : "Headwinds (0) · No active negative drivers"}
                  </span>
                </div>
              )}
              {negDrivers.length > 0 && (
                <div className="space-y-2">
                  <div className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold text-[var(--semantic-loss)] uppercase">
                    <TrendDown size={14} />
                    <span>
                      {isId ? "Headwinds (Negatif)" : "Headwinds (Negative)"} ({negDrivers.length})
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    {negDrivers.map((d) => (
                      <ImpactDriverCard
                        key={d.id}
                        driver={d}
                        polarity="negative"
                        isId={isId}
                        isQuant={isQuant}
                        hyOasTooltip={hyOasTooltip}
                        onToggleDisabled={onToggleDisabled}
                        onSetWeight={onSetWeight}
                        onOpenSeriesProvenance={onOpenSeriesProvenance}
                        onNavigatePage={onNavigatePage}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {neutralOrOffDrivers.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-mono-num flex items-center gap-1 text-[10px] text-[var(--ink-muted)] uppercase">
                <Minus size={12} />
                <span>
                  {isId ? "Netral / Dinonaktifkan" : "Neutral / Disabled"} (
                  {neutralOrOffDrivers.length})
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {neutralOrOffDrivers.map((d) => {
                  const sliderMax = Math.max(30, d.baseWeight * 2)
                  const showHyOasPill = isCreditOasDriver(d)
                  return (
                    <div
                      key={d.id}
                      className={cn(
                        "space-y-1.5 rounded-[4px] border border-border bg-secondary/40 px-2.5 py-2 text-xs",
                        d.disabled && "opacity-60"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate font-medium text-foreground">{d.label}</span>
                            {showHyOasPill && <HyOas3yWindowPill tooltip={hyOasTooltip} />}
                          </div>
                          <div className="font-mono-num truncate text-[10px] text-[var(--ink-muted)]">
                            {humanizeImpactText(d.reading)}
                          </div>
                        </div>
                        {isQuant && (
                          <Switch
                            checked={!d.disabled}
                            onCheckedChange={() => onToggleDisabled(d.id)}
                            aria-label={`Toggle ${d.label}`}
                          />
                        )}
                      </div>
                      {isQuant && (
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num w-14 shrink-0 text-[10px] text-[var(--ink-muted)]">
                            w: {d.effectiveWeight}
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={sliderMax}
                            step={1}
                            disabled={d.disabled}
                            value={d.effectiveWeight}
                            onChange={(e) => onSetWeight(d.id, Number(e.target.value), d.baseWeight)}
                            aria-label={`${d.label} weight`}
                            className="h-1.5 w-full accent-[var(--accent-phi)] disabled:opacity-40"
                          />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
      </div>
    </CollapsibleDeepDive>
  )
}
