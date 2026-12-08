import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { CaretDown, CaretUp, Warning } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchI101Api } from "@/lib/apiI101"
import { useChartPalette } from "@/lib/chartPalette"
import { buildMacroFairValueReceipt } from "@/lib/auditReceipts"
import { cn } from "@/lib/utils"
import { AuditExportMenu, AuditMathButton } from "@/components/AuditExportMenu"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  MacroFairValueDetail,
  extractCatalogSeriesId,
  formatAnchorLevel,
  fvAsNum,
  fvAsRec,
  fvAsStr,
  normalizeAnchorModel,
  type NormalizedAnchorModel
} from "./MacroFairValueDetail"

const ANCHOR_ORDER: readonly string[] = [
  "DXY",
  "EURUSD",
  "USDJPY",
  "GBPUSD",
  "AUDUSD",
  "USDCAD",
  "USDCHF",
  "NZDUSD",
  "XAUUSD",
  "XAGUSD",
  "CL1",
  "HG1",
  "DGS10",
  "US500",
  "NQ1",
  "BTCUSD"
]

type FvCategory = "all" | "fx" | "commodities" | "equities_rates_crypto"

const FV_FX_SET = new Set(["DXY", "EURUSD", "USDJPY", "GBPUSD", "AUDUSD", "USDCAD", "USDCHF", "NZDUSD"])
const FV_COMMOD_SET = new Set(["XAUUSD", "XAGUSD", "CL1", "HG1"])

function anchorCategory(anchor: string): Exclude<FvCategory, "all"> {
  if (FV_FX_SET.has(anchor)) return "fx"
  if (FV_COMMOD_SET.has(anchor)) return "commodities"
  return "equities_rates_crypto"
}

const FAIR_VALUE_DEEP_DIVE_ALIAS: Readonly<Record<string, string>> = {
  US500: "ES1",
  SPX: "ES1"
}

export function resolveFairValueDeepDiveSymbol(symbol: string): string {
  const key = symbol.trim().toUpperCase()
  return FAIR_VALUE_DEEP_DIVE_ALIAS[key] ?? key
}

import { resolveBeiVsExpInfBp } from "@/lib/i110TerminalHelpers"

export { resolveBeiVsExpInfBp }

export interface MacroFairValueCardProps {
  readonly isId?: boolean
  readonly defaultAnchor?: string
}

export function MacroFairValueCard({ isId: isIdProp, defaultAnchor }: MacroFairValueCardProps) {
  const { locale, theme, openSeriesProvenance, openAssetDeepDive } = useTerminal()
  const isId = isIdProp ?? locale === "id"
  const palette = useChartPalette(theme)

  const query = useQuery({
    queryKey: ["watch", "i101", "fair-value"],
    queryFn: ({ signal }) => watchI101Api.fairValue(signal),
    staleTime: 120_000,
    retry: 1
  })

  const fvRoot = fvAsRec(query.data?.fairValue)
  const rawModels = fvAsRec(query.data?.models ?? fvRoot?.models)
  const irpBlock = fvAsRec(fvRoot?.inflationRiskPremium)

  const models = useMemo<readonly NormalizedAnchorModel[]>(() => {
    if (!rawModels) return []
    const seen = new Set<string>()
    const list: NormalizedAnchorModel[] = []
    for (const key of [...ANCHOR_ORDER, ...Object.keys(rawModels)]) {
      if (seen.has(key) || !Object.prototype.hasOwnProperty.call(rawModels, key)) continue
      seen.add(key)
      const parsed = normalizeAnchorModel(key, rawModels[key])
      if (parsed) list.push(parsed)
    }
    return list
  }, [rawModels])

  const [expandedAnchor, setExpandedAnchor] = useState<string | null>(defaultAnchor ?? null)
  const [category, setCategory] = useState<FvCategory>("all")

  const filteredModels = useMemo<readonly NormalizedAnchorModel[]>(
    () => (category === "all" ? models : models.filter((m) => anchorCategory(m.anchor) === category)),
    [category, models]
  )

  const activeExpandedModel = useMemo(() => {
    if (!expandedAnchor) return null
    return models.find((m) => m.anchor === expandedAnchor) ?? null
  }, [expandedAnchor, models])

  const irp10y = fvAsNum(query.data?.irp10y ?? irpBlock?.irp10y)
  const irpModelBp =
    fvAsNum(irpBlock?.irpModel10yBp) ?? (irp10y !== null ? Number((irp10y * 100).toFixed(1)) : null)
  const tipsLiq10yBp = fvAsNum(query.data?.tipsLiq10yBp ?? irpBlock?.tipsLiq10yBp)
  const beiVsExpInfBp = resolveBeiVsExpInfBp(irpBlock)
  const t10yiePct = fvAsNum(irpBlock?.t10yiePct)
  const expinf10yPct = fvAsNum(irpBlock?.expinf10yPct)
  const okCount = fvAsNum(fvRoot?.okCount) ?? models.filter((m) => m.status === "ok").length
  const decoupledAnchors = useMemo<readonly string[]>(() => {
    const raw = fvRoot?.decoupledAnchors
    if (Array.isArray(raw)) {
      const cleaned = raw.map((x) => String(x).trim()).filter(Boolean)
      if (cleaned.length > 0) return cleaned
    }
    return models.filter((m) => m.status === "ok" && m.regimeDecoupled).map((m) => m.anchor)
  }, [fvRoot?.decoupledAnchors, models])
  const decoupledCount = decoupledAnchors.length
  const asOfDisplay = query.data?.asOfUtc ?? fvAsStr(fvRoot?.asOf)
  const fairValueReceipt = useMemo(
    () =>
      models.length > 0
        ? buildMacroFairValueReceipt({
            asOf: asOfDisplay ?? "—",
            selectedAnchor: expandedAnchor,
            irp10y,
            tipsLiq10yBp,
            models: models.map((m) => ({
              anchor: m.anchor,
              status: m.status,
              asOf: m.asOf,
              actual: m.actual,
              fairValue: m.fairValue,
              mispricingPct: m.mispricingPct,
              mispricingBp: m.mispricingBp,
              fairValueZ: m.fairValueZ,
              valuationState: m.valuationState,
              regimeDecoupled: m.regimeDecoupled,
              activeFactors: m.factorContributions.map((f) => f.factorKey),
              ecm: {
                gamma: m.ecmGamma,
                tGamma: m.ecmTGamma,
                halfLifeDays: m.ecmHalfLifeDays,
                r2Oos: m.ecmR2Oos,
                regimeDecoupled: m.regimeDecoupled
              }
            }))
          })
        : null,
    [models, asOfDisplay, expandedAnchor, irp10y, tipsLiq10yBp]
  )

  if (query.isLoading) {
    return <Skeleton className="h-80 w-full rounded-[6px]" />
  }

  if (query.isError) {
    return (
      <div className="hairline-panel flex flex-wrap items-center justify-between gap-2 p-4 text-xs text-[var(--semantic-loss)]">
        <span>
          {isId
            ? "Gagal memuat model Cross-Asset Macro Fair-Value Residual Z."
            : "Failed to load Cross-Asset Macro Fair-Value Residual Z models."}
        </span>
        <Button size="xs" variant="secondary" onClick={() => query.refetch()}>
          {isId ? "Coba lagi" : "Retry"}
        </Button>
      </div>
    )
  }

  const handleOpenAnchorTarget = (m: NormalizedAnchorModel) => {
    if (m.isYield || (m.targetSource && !m.targetSource.startsWith("PRICE:"))) {
      const sid = extractCatalogSeriesId(m.targetSource) ?? "FRED:DGS10"
      openSeriesProvenance(sid)
      return
    }
    openAssetDeepDive(resolveFairValueDeepDiveSymbol(m.anchor))
  }

  const handleOpenFactorRef = (seriesRef: string | null) => {
    if (!seriesRef) return
    const sid = extractCatalogSeriesId(seriesRef)
    if (!sid) return
    if (sid.startsWith("PRICE:")) {
      openAssetDeepDive(resolveFairValueDeepDiveSymbol(sid.replace("PRICE:", "")))
      return
    }
    openSeriesProvenance(sid)
  }

  return (
    <FunnelPanel
      className="min-w-0 max-w-full"
      title={
        isId
          ? "Cross-Asset Macro Fair-Value Residual Z (Strict PIT Ridge 504D + Gerbang ECM)"
          : "Cross-Asset Macro Fair-Value Residual Z (Strict PIT 504D Ridge + ECM Gate)"
      }
      stage="MAIN"
      glossaryKey="macro_fair_value_z"
      asOfUtc={asOfDisplay}
      beginnerSummary={
        isId
          ? `Skor +2σ berarti harga aset diperdagangkan di atas nilai wajar fundamental makronya (mahal), sedangkan -2σ berarti di bawah fundamentalnya (murah). Jika status Regime Decoupled aktif, hubungan makro historis sedang berubah struktural sehingga sinyal rata-rata balik tidak valid.`
          : `A +2σ reading means the asset trades above macro fundamentals (rich), while -2σ means it trades below fundamentals (cheap). When Regime Decoupled is flagged, historical macro linkage has broken structurally and mean-reversion signals should not be faded.`
      }
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          {fairValueReceipt && <AuditMathButton receipt={fairValueReceipt} />}
          {models.length > 0 && (
            <AuditExportMenu
              title="Cross-Asset Macro Fair-Value Residual Z"
              formula="Z_FV = e_t / rms_126(e) (uncentered RMS); PIT 504D Rolling Ridge + 252D ECM Gate (OOS DF N=1 5% CV -2.87, MacKinnon 2010 N=1 OOS)"
              csvFilename="arkwatch-macro-fair-value.csv"
              csvHeaders={[
                "anchor",
                "actual",
                "fair_value",
                "mispricing",
                "fair_value_z",
                "valuation_state",
                "regime_decoupled",
                "ecm_half_life_days",
                "ecm_r2_oos",
                "as_of"
              ]}
              csvRows={models.map((m) => [
                m.anchor,
                m.actual,
                m.fairValue,
                m.isYield ? m.mispricingBp : m.mispricingPct,
                m.fairValueZ,
                m.valuationState,
                m.regimeDecoupled ? "true" : "false",
                m.ecmHalfLifeDays,
                m.ecmR2Oos,
                m.asOf
              ])}
              seriesIds={["FRED:DGS10", "FRED:DFII10", "FRED:T10YIE", "CLEVE:IRP_10Y_MODEL"]}
            />
          )}
          <Badge variant="secondary">
            {okCount}/{models.length || 16} OK
          </Badge>
          {decoupledCount > 0 && (
            <Badge variant="warn">
              {decoupledCount} Decoupled
            </Badge>
          )}
        </div>
      }
    >
      {!query.data?.available || models.length === 0 ? (
        <div className="hairline-subtle flex h-36 items-center justify-center rounded-[4px] px-4 text-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Menunggu snapshot quant:macro_fair_value dari pipeline EOD."
            : "Awaiting quant:macro_fair_value snapshot from the EOD quant pipeline."}
        </div>
      ) : (
        <div className="min-w-0 max-w-full space-y-4">
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => openSeriesProvenance("CLEVE:IRP_10Y_MODEL")}
              className="cursor-pointer rounded-[5px] border border-border bg-secondary/45 p-2.5 text-left transition-colors hover:border-[var(--accent-phi)]"
            >
              <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                CLEVE:IRP_10Y_MODEL
              </div>
              <div className="font-mono-num mt-1 text-base font-semibold text-[var(--accent-phi)]">
                {irp10y !== null ? `${irp10y >= 0 ? "+" : ""}${irp10y.toFixed(2)}%` : "—"}
                {irpModelBp !== null && (
                  <span className="ml-1.5 text-xs text-[var(--ink-secondary)]">
                    ({irpModelBp >= 0 ? "+" : ""}
                    {irpModelBp.toFixed(1)} bp)
                  </span>
                )}
              </div>
              <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
                {isId ? "Premi Risiko Inflasi 10Y · Klik audit" : "10Y Inflation Risk Premium · Audit"}
              </div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance("FRED:DFII10")}
              className="cursor-pointer rounded-[5px] border border-border bg-secondary/45 p-2.5 text-left transition-colors hover:border-[var(--accent-phi)]"
            >
              <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                {isId ? "Likuiditas TIPS 10Y" : "10Y TIPS Liquidity"}
              </div>
              <div
                className="font-mono-num mt-1 text-base font-semibold"
                style={{
                  color:
                    tipsLiq10yBp === null
                      ? "var(--ink-muted)"
                      : tipsLiq10yBp >= 40
                        ? "var(--semantic-warn)"
                        : "var(--ink-primary)"
                }}
              >
                {tipsLiq10yBp !== null
                  ? `${tipsLiq10yBp >= 0 ? "+" : ""}${tipsLiq10yBp.toFixed(1)} bp`
                  : "—"}
              </div>
              <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
                DFII10 − CLEVE:REALRATE_10Y
              </div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance("FRED:T10YIE")}
              className="cursor-pointer rounded-[5px] border border-border bg-secondary/45 p-2.5 text-left transition-colors hover:border-[var(--accent-phi)]"
            >
              <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                {isId ? "BEI vs Ekspektasi Model" : "BEI vs Model ExpInf"}
              </div>
              <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                {beiVsExpInfBp !== null
                  ? `${beiVsExpInfBp >= 0 ? "+" : ""}${beiVsExpInfBp.toFixed(1)} bp`
                  : "—"}
              </div>
              <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
                T10YIE {t10yiePct !== null ? `${t10yiePct.toFixed(2)}%` : "—"} vs{" "}
                {expinf10yPct !== null ? `${expinf10yPct.toFixed(2)}%` : "—"}
              </div>
            </button>

            <div className="rounded-[5px] border border-border bg-secondary/45 p-2.5">
              <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                {isId ? "Integritas Gerbang ECM" : "ECM Gate Integrity"}
              </div>
              <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                {okCount - decoupledCount} / {okCount}{" "}
                <span className="text-xs font-normal text-[var(--ink-secondary)]">
                  {isId ? "terkointegrasi" : "cointegrated"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 truncate text-[10px] text-[var(--semantic-warn)]">
                {decoupledCount > 0
                  ? `${isId ? "Terlepas" : "Decoupled"} (${decoupledCount}): ${decoupledAnchors.join(", ")}`
                  : isId
                    ? "Semua jangkar stabil"
                    : "All anchors cointegrated"}
              </div>
            </div>
          </div>

          {decoupledAnchors.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-[4px] border border-[var(--semantic-warn)]/35 bg-[var(--semantic-warn-soft)]/30 px-2.5 py-1.5 text-[11px]">
              <span className="font-mono-num text-[10px] font-semibold text-[var(--semantic-warn)] uppercase">
                {isId ? "Jangkar Regime Decoupled:" : "Decoupled Anchors:"}
              </span>
              {decoupledAnchors.map((anchor) => (
                <button
                  key={anchor}
                  type="button"
                  onClick={() => setExpandedAnchor(anchor)}
                  className="font-mono-num cursor-pointer rounded-[3px] border border-[var(--semantic-warn)]/45 bg-card px-1.5 py-0.5 text-[10px] font-semibold text-foreground transition-colors hover:border-[var(--accent-phi)]"
                >
                  {anchor}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", labelId: `Semua (${models.length})`, labelEn: `All (${models.length})` },
                {
                  id: "fx",
                  labelId: `FX & DXY (${models.filter((m) => anchorCategory(m.anchor) === "fx").length})`,
                  labelEn: `FX & DXY (${models.filter((m) => anchorCategory(m.anchor) === "fx").length})`
                },
                {
                  id: "commodities",
                  labelId: `Logam & Energi (${models.filter((m) => anchorCategory(m.anchor) === "commodities").length})`,
                  labelEn: `Metals & Energy (${models.filter((m) => anchorCategory(m.anchor) === "commodities").length})`
                },
                {
                  id: "equities_rates_crypto",
                  labelId: `Indeks, Rates & Kripto (${models.filter((m) => anchorCategory(m.anchor) === "equities_rates_crypto").length})`,
                  labelEn: `Equities, Rates & Crypto (${models.filter((m) => anchorCategory(m.anchor) === "equities_rates_crypto").length})`
                }
              ] as const
            ).map((tab) => {
              const active = category === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={cn(
                    "font-mono-num min-h-[28px] cursor-pointer rounded-[4px] border px-2.5 py-1 text-[10px] font-semibold transition-colors",
                    active
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                      : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:text-foreground"
                  )}
                >
                  {isId ? tab.labelId : tab.labelEn}
                </button>
              )
            })}
          </div>

          <div className="max-w-full overflow-x-auto rounded-[4px] border border-border">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead>
                <tr className="font-mono-num border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
                  <th className="px-2.5 py-2">{isId ? "Jangkar" : "Anchor"}</th>
                  <th className="px-2 py-2 text-right">{isId ? "Aktual" : "Actual"}</th>
                  <th className="px-2 py-2 text-right">{isId ? "Nilai Wajar" : "Fair Value"}</th>
                  <th className="px-2 py-2 text-right">{isId ? "Salah Harga" : "Mispricing"}</th>
                  <th className="px-2 py-2">Residual Z (126D)</th>
                  <th className="px-2 py-2">{isId ? "Status & ECM Half-Life" : "State & ECM Half-Life"}</th>
                  <th className="px-2.5 py-2 text-right">{isId ? "Faktor" : "Detail"}</th>
                </tr>
              </thead>
              <tbody className="font-mono-num divide-y divide-border/60">
                {filteredModels.map((m) => {
                  const isOpen = expandedAnchor === m.anchor
                  const z = m.fairValueZ
                  const clamped = z !== null ? Math.max(-3, Math.min(3, z)) : 0
                  const widthPct = (Math.abs(clamped) / 3) * 50
                  const leftPct = clamped >= 0 ? 50 : 50 - widthPct
                  const barColor =
                    z === null
                      ? "var(--ink-muted)"
                      : m.regimeDecoupled
                        ? "var(--semantic-warn)"
                        : z >= 1.5
                          ? "var(--semantic-loss)"
                          : z <= -1.5
                            ? "var(--semantic-profit)"
                            : "var(--accent-phi)"
                  const mispVal = m.isYield ? m.mispricingBp : m.mispricingPct
                  const mispText = m.isYield
                    ? m.mispricingBp !== null
                      ? `${m.mispricingBp >= 0 ? "+" : ""}${m.mispricingBp.toFixed(1)} bp`
                      : "—"
                    : m.mispricingPct !== null
                      ? `${m.mispricingPct >= 0 ? "+" : ""}${m.mispricingPct.toFixed(2)}%`
                      : "—"
                  const valBadge = m.regimeDecoupled
                    ? { text: "REGIME DECOUPLED", variant: "warn" as const }
                    : m.valuationState === "RICH"
                      ? { text: isId ? "MAHAL (RICH)" : "RICH", variant: "loss" as const }
                      : m.valuationState === "CHEAP"
                        ? { text: isId ? "MURAH (CHEAP)" : "CHEAP", variant: "profit" as const }
                        : m.valuationState === "FAIR"
                          ? { text: isId ? "WAJAR (FAIR)" : "FAIR", variant: "secondary" as const }
                          : { text: m.valuationState, variant: "outline" as const }

                  return (
                    <tr
                      key={m.anchor}
                      tabIndex={0}
                      onClick={() => setExpandedAnchor((prev) => (prev === m.anchor ? null : m.anchor))}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault()
                          setExpandedAnchor((prev) => (prev === m.anchor ? null : m.anchor))
                        }
                      }}
                      className={cn(
                        "cursor-pointer transition-colors hover:bg-secondary/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-phi)]",
                        isOpen && "bg-[var(--accent-phi-soft)]/20"
                      )}
                    >
                      <td className="px-2.5 py-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleOpenAnchorTarget(m)
                          }}
                          className="cursor-pointer font-semibold text-[var(--accent-phi)] hover:underline"
                        >
                          {m.anchor}
                          {m.alias !== m.anchor ? ` (${m.alias})` : ""}
                        </button>
                        <div className="text-[9px] text-[var(--ink-muted)]">{m.asOf ?? "—"}</div>
                      </td>
                      <td className="px-2 py-2 text-right font-semibold text-foreground whitespace-nowrap">
                        {formatAnchorLevel(m.actual, m.isYield, m.actual)}
                      </td>
                      <td className="px-2 py-2 text-right text-[var(--ink-secondary)] whitespace-nowrap">
                        {formatAnchorLevel(m.fairValue, m.isYield, m.actual)}
                      </td>
                      <td
                        className="px-2 py-2 text-right font-semibold whitespace-nowrap"
                        style={{
                          color:
                            mispVal === null
                              ? "var(--ink-muted)"
                              : m.regimeDecoupled
                                ? "var(--semantic-warn)"
                                : mispVal > 0
                                  ? "var(--semantic-loss)"
                                  : mispVal < 0
                                    ? "var(--semantic-profit)"
                                    : "var(--ink-secondary)"
                        }}
                      >
                        {mispText}
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="w-12 font-semibold" style={{ color: barColor }}>
                            {z !== null ? `${z >= 0 ? "+" : ""}${z.toFixed(2)}σ` : "—"}
                          </span>
                          <div className="relative h-2.5 w-24 overflow-hidden rounded-[2px] border border-border bg-secondary">
                            <div className="absolute top-0 bottom-0 left-1/2 w-px bg-[var(--border-strong)]" />
                            {z !== null && (
                              <div
                                className="absolute top-0.5 bottom-0.5 rounded-[1px]"
                                style={{
                                  left: `${leftPct}%`,
                                  width: `${Math.max(widthPct, 2)}%`,
                                  background: barColor,
                                  opacity: m.regimeDecoupled ? 0.55 : 0.9
                                }}
                              />
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={valBadge.variant}>
                            {m.regimeDecoupled && <Warning size={10} />}
                            <span>{valBadge.text}</span>
                          </Badge>
                          <span className="text-[10px] text-[var(--ink-muted)]">
                            HL {m.ecmHalfLifeDays !== null ? `${m.ecmHalfLifeDays.toFixed(1)}d` : "∞"} · R²{" "}
                            {m.ecmR2Oos !== null ? m.ecmR2Oos.toFixed(2) : "—"}
                          </span>
                        </div>
                      </td>
                      <td className="px-2.5 py-2 text-right whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-[10px] text-[var(--accent-phi)]">
                          <span>{m.factorContributions.length}F</span>
                          {isOpen ? <CaretUp size={12} /> : <CaretDown size={12} />}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {activeExpandedModel && (
            <MacroFairValueDetail
              model={activeExpandedModel}
              palette={palette}
              isId={isId}
              onOpenTarget={handleOpenAnchorTarget}
              onOpenFactorRef={handleOpenFactorRef}
            />
          )}
        </div>
      )}
    </FunnelPanel>
  )
}
