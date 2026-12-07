import type { WatchGoldSafeHavenParadox, WatchQuantCorrelationResponse } from "@/lib/api"
import { buildSystemicRiskReceipt } from "@/lib/auditReceipts"
import { formatNumber, formatSigned } from "@/lib/format"
import { AuditMathButton } from "@/components/AuditExportMenu"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

function resolveGoldParadoxState(
  paradox: WatchGoldSafeHavenParadox,
  isId: boolean
): {
  readonly status: "EXPLOSIVE_PARADOX" | "CO_MOVING" | "NORMAL"
  readonly variant: "loss" | "warn" | "profit"
  readonly label: string
} {
  const status =
    paradox.status ??
    (paradox.severity === "PARADOX"
      ? "EXPLOSIVE_PARADOX"
      : paradox.severity === "WATCH" || paradox.severity === "ELEVATED"
        ? "CO_MOVING"
        : "NORMAL")
  if (status === "EXPLOSIVE_PARADOX") {
    return {
      status,
      variant: "loss",
      label: isId ? "Paradoks Eksplosif" : "Explosive Paradox"
    }
  }
  if (status === "CO_MOVING") {
    return {
      status,
      variant: "warn",
      label: isId ? "Bergerak Searah" : "Co-Moving"
    }
  }
  return {
    status: "NORMAL",
    variant: "profit",
    label: "Normal"
  }
}

export interface QuantSystemicRiskCardsProps {
  readonly corrData: WatchQuantCorrelationResponse
  readonly isId: boolean
}

export function QuantSystemicRiskCards({ corrData, isId }: QuantSystemicRiskCardsProps) {
  const gp = corrData.goldSafeHavenParadox
  const paradoxUi = resolveGoldParadoxState(gp, isId)
  const isPsy = gp.bsadfSource === "psy_2015"

  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      <Card>
        <CardHeader className="py-2.5">
          <CardTitle className="text-xs">
            <GlossaryTerm
              termKey="absorption_ratio"
              label={isId ? "Rasio Absorpsi (AR)" : "Absorption Ratio (AR)"}
            />
          </CardTitle>
          <div className="flex items-center gap-1.5">
            <AuditMathButton receipt={buildSystemicRiskReceipt(corrData)} />
            <Badge
              variant={
                corrData.systemicRisk.absorptionRatio.current === null
                  ? "secondary"
                  : corrData.systemicRisk.absorptionRatio.fragilityAlert
                    ? "loss"
                    : "profit"
              }
            >
              {corrData.systemicRisk.absorptionRatio.current === null
                ? "—"
                : corrData.systemicRisk.absorptionRatio.fragilityAlert
                  ? isId
                    ? "Waspada Rapuh"
                    : "Fragility Alert"
                  : isId
                    ? "Tersebar Normal"
                    : "Normal Dispersion"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-2 pt-3">
          <div className="font-mono-num flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-foreground">
              {corrData.systemicRisk.absorptionRatio.current !== null
                ? `${(corrData.systemicRisk.absorptionRatio.current * 100).toFixed(1)}%`
                : "—"}
            </span>
            <span
              className="text-xs font-semibold"
              style={{
                color:
                  corrData.systemicRisk.absorptionRatio.deltaArZ === null
                    ? "var(--ink-muted)"
                    : corrData.systemicRisk.absorptionRatio.deltaArZ >= 1
                      ? "var(--semantic-loss)"
                      : "var(--ink-secondary)"
              }}
            >
              ΔAR Z {formatSigned(corrData.systemicRisk.absorptionRatio.deltaArZ, 2)}σ
            </span>
          </div>
          <div className="font-mono-num grid grid-cols-2 gap-2 text-[11px] text-[var(--ink-secondary)]">
            <div>
              15D Avg:{" "}
              <strong className="text-foreground">
                {corrData.systemicRisk.absorptionRatio.mean15d !== null
                  ? `${(corrData.systemicRisk.absorptionRatio.mean15d * 100).toFixed(1)}%`
                  : "—"}
              </strong>
            </div>
            <div>
              252D Avg:{" "}
              <strong className="text-foreground">
                {corrData.systemicRisk.absorptionRatio.mean252d !== null
                  ? `${(corrData.systemicRisk.absorptionRatio.mean252d * 100).toFixed(1)}%`
                  : "—"}
              </strong>
            </div>
          </div>
          <p className="text-[11px] leading-snug text-[var(--ink-muted)]">
            {isId
              ? `Porsi varians 14 aset yang terserap oleh ${corrData.systemicRisk.absorptionRatio.topK} faktor utama; lonjakan cepat menandakan diversifikasi menyempit.`
              : `Variance share absorbed by top ${corrData.systemicRisk.absorptionRatio.topK} eigenvectors; rapid spikes warn of tight cross-market coupling.`}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="py-2.5">
          <CardTitle className="text-xs">
            <GlossaryTerm
              termKey="mahalanobis_turbulence"
              label={isId ? "Turbulensi Mahalanobis" : "Mahalanobis Turbulence"}
            />
          </CardTitle>
          <Badge
            variant={
              corrData.systemicRisk.turbulence.percentile === null
                ? "secondary"
                : corrData.systemicRisk.turbulence.regimeShiftAlert
                  ? "loss"
                  : "secondary"
            }
          >
            {corrData.systemicRisk.turbulence.percentile === null
              ? "—"
              : corrData.systemicRisk.turbulence.regimeShiftAlert
                ? isId
                  ? "Pergeseran Rezim"
                  : "Regime Shift"
                : isId
                  ? "Tenang"
                  : "Contained"}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-2 pt-3">
          <div className="font-mono-num flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-foreground">
              {corrData.systemicRisk.turbulence.percentile !== null
                ? `P${formatNumber(corrData.systemicRisk.turbulence.percentile, 0)}`
                : "—"}
            </span>
            <span className="text-xs text-[var(--ink-secondary)]">
              dₜ {formatNumber(corrData.systemicRisk.turbulence.normalizedDt, 2)}
            </span>
          </div>
          <div className="font-mono-num grid grid-cols-2 gap-2 text-[11px] text-[var(--ink-secondary)]">
            <div>
              Corr Surprise Cₜ:{" "}
              <strong
                style={{
                  color:
                    corrData.systemicRisk.turbulence.correlationSurprise === null
                      ? "var(--ink-muted)"
                      : corrData.systemicRisk.turbulence.correlationSurprise > 1.25
                        ? "var(--semantic-warn)"
                        : "var(--ink-primary)"
                }}
              >
                {formatNumber(corrData.systemicRisk.turbulence.correlationSurprise, 2)}
              </strong>
            </div>
            <div>
              Mag Mₜ:{" "}
              <strong className="text-foreground">
                {formatNumber(corrData.systemicRisk.turbulence.magnitudeSurprise, 2)}
              </strong>
            </div>
          </div>
          <p className="text-[11px] leading-snug text-[var(--ink-muted)]">
            {isId
              ? "Mengukur kejanggalan pergerakan harian dan kejutan korelasi lintas aset dibanding kovarians normal."
              : "Measures statistical unusualness of daily returns and correlation surprise versus trailing covariance."}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="py-2.5">
          <CardTitle className="text-xs">
            {isId ? "Beta Saham–Obligasi (CPV)" : "Stock–Bond Beta (CPV)"}
          </CardTitle>
          <Badge
            variant={
              corrData.stockBondBeta.regime === "INFLATION_SUPPLY"
                ? "warn"
                : corrData.stockBondBeta.regime === "GROWTH_HEDGE"
                  ? "profit"
                  : "secondary"
            }
          >
            {corrData.stockBondBeta.regime === "INFLATION_SUPPLY"
              ? isId
                ? "Inflasi / Suplai"
                : "Inflation Supply"
              : corrData.stockBondBeta.regime === "GROWTH_HEDGE"
                ? isId
                  ? "Lindung Nilai Growth"
                  : "Growth Hedge"
                : isId
                  ? "Netral"
                  : "Neutral"}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-2 pt-3">
          <div className="font-mono-num flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-foreground">
              {formatSigned(corrData.stockBondBeta.beta60d, 2)}
            </span>
            <span className="text-xs text-[var(--ink-secondary)]">
              252D {formatSigned(corrData.stockBondBeta.beta252d, 2)}
            </span>
          </div>
          <div className="font-mono-num grid grid-cols-2 gap-2 text-[11px] text-[var(--ink-secondary)]">
            <div>
              Real β60D:{" "}
              <strong className="text-foreground">
                {formatSigned(corrData.stockBondBeta.realYieldBeta60d, 2)}
              </strong>
            </div>
            <div>
              BEI ρ60D:{" "}
              <strong className="text-foreground">
                {formatSigned(corrData.stockBondBeta.breakevenCorr60d, 2)}
              </strong>
            </div>
          </div>
          <p className="line-clamp-2 text-[11px] leading-snug text-[var(--ink-muted)]">
            {isId ? corrData.stockBondBeta.summaryId : corrData.stockBondBeta.summaryEn}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="py-2.5">
          <CardTitle className="text-xs">
            {isId ? "Paradoks Emas–Saham (BIS)" : "Gold–Equity Paradox (BIS)"}
          </CardTitle>
          <div className="flex flex-wrap items-center gap-1">
            {isPsy ? (
              <Badge variant="phi" className="text-[9px]">
                PSY (2015) BSADF + GSADF
              </Badge>
            ) : (
              <Badge variant="warn" className="text-[9px]">
                PROXY
              </Badge>
            )}
            {gp.etfVsCotDiverging && (
              <Badge variant="warn" className="text-[9px]">
                ETF ≠ COT
              </Badge>
            )}
            <Badge variant={paradoxUi.variant}>{paradoxUi.label}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-2 pt-3">
          <div className="font-mono-num flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-foreground">
              {formatSigned(gp.corrXauEs1_60d, 2)}
            </span>
            <span className="text-xs text-[var(--ink-secondary)]">
              20D {formatSigned(gp.corrXauEs1_20d, 2)} · 252D {formatSigned(gp.corrXauEs1_252d, 2)}
            </span>
          </div>
          <div className="font-mono-num grid grid-cols-2 gap-2 text-[11px] text-[var(--ink-secondary)]">
            <div>
              XAU <GlossaryTerm termKey="bsadf_bubble_monitor" label="BSADF" />:{" "}
              <strong
                style={{
                  color:
                    (gp.bsadfXauStat ?? gp.bsadfProxyXau) === null ||
                    (gp.bsadfXauStat ?? gp.bsadfProxyXau) === undefined
                      ? "var(--ink-muted)"
                      : gp.bsadfXauExplosive
                        ? "var(--semantic-loss)"
                        : "var(--ink-primary)"
                }}
              >
                {formatNumber(gp.bsadfXauStat ?? gp.bsadfProxyXau, 2)}
              </strong>
              {typeof gp.bsadfXauCv95 === "number" && (
                <span className="text-[10px] text-[var(--ink-muted)]">
                  /{formatNumber(gp.bsadfXauCv95, 2)}
                </span>
              )}
            </div>
            <div>
              ES1 BSADF:{" "}
              <strong
                style={{
                  color:
                    (gp.bsadfEs1Stat ?? gp.bsadfProxyEs1) === null ||
                    (gp.bsadfEs1Stat ?? gp.bsadfProxyEs1) === undefined
                      ? "var(--ink-muted)"
                      : gp.bsadfEs1Explosive
                        ? "var(--semantic-loss)"
                        : "var(--ink-primary)"
                }}
              >
                {formatNumber(gp.bsadfEs1Stat ?? gp.bsadfProxyEs1, 2)}
              </strong>
              {typeof gp.bsadfEs1Cv95 === "number" && (
                <span className="text-[10px] text-[var(--ink-muted)]">
                  /{formatNumber(gp.bsadfEs1Cv95, 2)}
                </span>
              )}
            </div>
          </div>
          {typeof gp.bsadfXauGsadfStat === "number" && (
            <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
              XAU GSADF (FW 95%):{" "}
              <strong
                style={{
                  color:
                    typeof gp.bsadfXauGsadfCv95 === "number" &&
                    gp.bsadfXauGsadfStat > gp.bsadfXauGsadfCv95
                      ? "var(--semantic-loss)"
                      : "var(--ink-primary)"
                }}
              >
                {formatNumber(gp.bsadfXauGsadfStat, 2)}
              </strong>
              {typeof gp.bsadfXauGsadfCv95 === "number" && (
                <span className="text-[var(--ink-muted)]">
                  /{formatNumber(gp.bsadfXauGsadfCv95, 2)}
                </span>
              )}
            </div>
          )}
          <p className="line-clamp-2 text-[11px] leading-snug text-[var(--ink-muted)]">
            {isId ? gp.noteId : gp.noteEn}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
