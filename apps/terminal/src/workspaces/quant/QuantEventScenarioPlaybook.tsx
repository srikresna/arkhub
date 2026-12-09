import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  computeEventScenarioPlaybook, computePortfolioEventScenarioImpact, computeRawPrintToSurpriseZ,
  normalizeCrmSymbolWithSign, SCENARIO_PROBABILISTIC_BOUNDARY_EN, SCENARIO_PROBABILISTIC_BOUNDARY_ID,
  type EventScenarioAssetInput, type EventScenarioOutcome, type ScenarioBookPosition
} from "@phark/shared"
import { Crosshair, ShieldWarning, SlidersHorizontal } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import {
  watchApi, watchI101Api, type QuantEventIntelligenceBundle, type QuantGlobalEventStudiesBundle,
  type QuantImpliedEventMoveItem, type QuantImpliedEventMovesBlock, type WatchGexCtaResponse
} from "@/lib/api"
import { buildEventScenarioReceipt } from "@/lib/auditReceiptsI108"
import { formatNumber, formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { AuditMathButton } from "@/components/AuditExportMenu"
import { useCrmSync } from "@/components/CrmBridgeActions"
import { CurrencyFlagBadge, CurrencyPairFlag } from "@/components/CurrencyFlagBadge"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { resolveEventStudyAssetAction } from "./quantUiHelpers"

type CategoryKey = "ALL" | "FX" | "METALS_ENERGY" | "INDEX_CRYPTO" | "OPEN_CRM"

const FX_SET = new Set(["EURUSD", "USDJPY", "GBPUSD", "AUDUSD", "USDCAD", "USDCHF", "NZDUSD", "DXY"])
const METALS_ENERGY_SET = new Set(["XAUUSD", "XAGUSD", "CL1", "BZ1", "HG1", "PL1"])
const INDEX_CRYPTO_SET = new Set(["ES1", "NQ1", "YM1", "BTCUSD", "ETHUSD", "TLT"])
const COUNTRY_TO_CURRENCY: Readonly<Record<string, string>> = {
  US: "USD", USA: "USD", EU: "EUR", EA: "EUR", DE: "EUR", UK: "GBP", GB: "GBP",
  JP: "JPY", AU: "AUD", CA: "CAD", CH: "CHF", NZ: "NZD", CN: "CNY"
}
const US_LABELS: Readonly<Record<string, readonly [string, string]>> = {
  CPI: ["CPI AS (Inflasi)", "US CPI Inflation"], CORE_CPI: ["Core CPI AS", "US Core CPI"],
  NFP: ["NFP AS (Tenaga Kerja)", "US Nonfarm Payrolls"], CORE_PCE: ["Core PCE AS", "US Core PCE"],
  FOMC: ["Keputusan FOMC", "FOMC Rate Decision"], ISM_MFG: ["ISM Manufaktur AS", "US ISM Manufacturing"],
  ISM_SVC: ["ISM Jasa AS", "US ISM Services"], RETAIL_SALES: ["Penjualan Ritel AS", "US Retail Sales"],
  GDP: ["PDB AS (GDP)", "US GDP"], JOBLESS_CLAIMS: ["Klaim Pengangguran AS", "US Jobless Claims"]
}

export interface QuantEventScenarioPlaybookProps {
  readonly eventIntelligence?: QuantEventIntelligenceBundle | null
  readonly globalEventStudies?: QuantGlobalEventStudiesBundle | null
  readonly gexData?: WatchGexCtaResponse | null
  readonly openTradesOverride?: readonly ScenarioBookPosition[]
  readonly isPendingOverride?: boolean
  readonly initialEventKey?: string
}

interface SelectableEvent {
  readonly key: string; readonly eventType: string; readonly label: string; readonly country: string
  readonly region: "US" | "GLOBAL"; readonly consensus: number | null; readonly sigmaPit: number | null
  readonly unit: string; readonly nowcastSkewZ: number | null; readonly assets: readonly EventScenarioAssetInput[]
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null)
const countryCurrency = (cc?: string | null) => COUNTRY_TO_CURRENCY[(cc ?? "US").trim().toUpperCase()] ?? "USD"

function extractDjksMap(raw: QuantEventIntelligenceBundle["impliedEventMoves"]) {
  const out = new Map<string, { expectedAbsMovePct: number | null; sigmaJPct: number | null; preEventIvPctl: number | null }>()
  if (!raw) return out
  const entries: [string, QuantImpliedEventMoveItem][] = Array.isArray(raw)
    ? raw.map((it) => [String(it.symbol ?? "").toUpperCase(), it])
    : Object.entries((raw as QuantImpliedEventMovesBlock).assets ?? {}).map(([k, v]) => [k.toUpperCase(), v])
  for (const [sym, item] of entries) {
    if (!sym) continue
    const pk = item.primaryPair ?? Object.keys(item.pairs ?? {})[0] ?? ""
    const pair = pk ? item.pairs?.[pk] : undefined
    const sigmaJPct = num(pair?.sigmaJPct ?? item.sigmaJPct) ?? (num(item.sigmaJ) !== null ? (item.sigmaJ as number) * 100 : null)
    const expectedAbsMovePct = num(item.expectedAbsMovePct ?? pair?.expectedAbsMovePct) ?? (sigmaJPct !== null ? sigmaJPct * 0.798 : null)
    out.set(sym, { expectedAbsMovePct, sigmaJPct, preEventIvPctl: num(item.preEventIvPctl) })
  }
  return out
}

function extractGexMap(gexResp: WatchGexCtaResponse | null | undefined) {
  const out = new Map<string, { gexRegime: string | null; netGex: number | null }>()
  const gexRoot = gexResp?.gex && typeof gexResp.gex === "object" ? (gexResp.gex as Record<string, unknown>) : null
  const prods = gexRoot?.products && typeof gexRoot.products === "object" ? (gexRoot.products as Record<string, unknown>) : null
  if (!prods) return out
  for (const [k, raw] of Object.entries(prods)) {
    if (!raw || typeof raw !== "object") continue
    const rec = raw as Record<string, unknown>
    const sym = String(rec.symbol ?? k).trim().toUpperCase()
    if (sym) out.set(sym, { gexRegime: typeof rec.regime === "string" ? rec.regime : null, netGex: num(rec.netGexUsd1Pct ?? rec.net_gex_usd_1pct ?? rec.netGex) })
  }
  return out
}

function fmtPrice(val: number | null, isFx: boolean, sym: string): string {
  if (val === null || !Number.isFinite(val)) return "-"
  return formatNumber(val, isFx ? (sym.endsWith("JPY") ? 3 : 5) : val < 10 ? 4 : val < 500 ? 2 : 1)
}

function OutcomeCell({ outcome, isFx, sym, isId }: { readonly outcome: EventScenarioOutcome; readonly isFx: boolean; readonly sym: string; readonly isId: boolean }) {
  const d0 = outcome.estD0Pct
  const color = d0 === null ? "var(--ink-muted)" : d0 > 0 ? "var(--semantic-profit)" : d0 < 0 ? "var(--semantic-loss)" : "var(--ink-secondary)"
  return (
    <td className="px-2.5 py-2 text-right align-top whitespace-nowrap">
      <div className="font-mono-num text-xs font-semibold" style={{ color }}>{d0 !== null ? `${formatSigned(d0, 2)}%` : "-"}</div>
      <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
        {fmtPrice(outcome.estTargetPrice, isFx, sym)}
        {isFx && outcome.estPips !== null ? ` (${formatSigned(outcome.estPips, 0)}p)` : ""}
      </div>
      <div className="mt-1 flex flex-wrap justify-end gap-1">
        {outcome.volPricingTag === "UNDERPRICED_VOL" && <Badge variant="warn" className="text-[9px]">{isId ? "VOL MURAH" : "UNDERPRICED VOL"}</Badge>}
        {outcome.volPricingTag === "IV_CRUSH_RISK" && <Badge variant="secondary" className="text-[9px]">IV CRUSH</Badge>}
        {outcome.cotSqueezeFlag === "SQUEEZE_RISK" && <Badge variant="loss" className="text-[9px]">{isId ? "RISIKO SQUEEZE" : "SQUEEZE RISK"}</Badge>}
        {outcome.cotSqueezeFlag === "CROWDED_TAILWIND" && <Badge variant="profit" className="text-[9px]">{isId ? "TAILWIND PADAT" : "CROWDED TAILWIND"}</Badge>}
        {outcome.gexAmplifierTag === "NEG_GAMMA_ACCEL" && <Badge variant="loss" className="text-[9px]">GEX -γ ACCEL</Badge>}
        {outcome.gexAmplifierTag === "POS_GAMMA_DAMPEN" && <Badge variant="outline" className="text-[9px]">GEX +γ DAMPEN</Badge>}
      </div>
    </td>
  )
}

export function QuantEventScenarioPlaybook({
  eventIntelligence: intelProp,
  globalEventStudies: globalProp,
  gexData: gexProp,
  openTradesOverride,
  isPendingOverride,
  initialEventKey
}: QuantEventScenarioPlaybookProps = {}) {
  const { locale, openAssetDeepDive, openSeriesProvenance, openCalculationReceipt } = useTerminal()
  const isId = locale === "id"
  const wbQuery = useQuery({ queryKey: ["watch", "quant", "workbench"], queryFn: watchApi.quantWorkbench, staleTime: 120_000, enabled: intelProp === undefined && globalProp === undefined })
  const gexQuery = useQuery({ queryKey: ["watch", "i101", "gex-cta"], queryFn: ({ signal }) => watchI101Api.gexCta(signal), staleTime: 120_000, retry: 1, enabled: gexProp === undefined })
  const crmSync = useCrmSync()

  const intel = intelProp !== undefined ? intelProp : (wbQuery.data?.eventIntelligence ?? null)
  const globalStudies = globalProp !== undefined ? globalProp : (wbQuery.data?.globalEventStudies ?? null)
  const gexData = gexProp !== undefined ? gexProp : (gexQuery.data ?? null)
  const isPending = isPendingOverride ?? (intelProp === undefined && globalProp === undefined && wbQuery.isPending)

  const openPositions = useMemo<readonly ScenarioBookPosition[]>(() => {
    if (openTradesOverride) return openTradesOverride
    return crmSync.openTrades.map((tr) => ({
      id: tr.id, symbol: tr.symbol, direction: tr.direction === "short" ? "SHORT" : "LONG",
      entryPrice: tr.entryPrice, positionSize: tr.positionSize, contractMultiplier: tr.contractMultiplier,
      notionalValue: tr.notionalValue, accountEquityAtEntry: tr.accountEquityAtEntry, riskAmount: tr.riskAmount
    }))
  }, [openTradesOverride, crmSync.openTrades])

  const openCrmAssetSet = useMemo(() => new Set(openPositions.map((p) => normalizeCrmSymbolWithSign(p.symbol).asset)), [openPositions])
  const activeRegime = intel?.currentMacroRegime?.regime ?? globalStudies?.currentMacroRegime?.regime ?? "UNKNOWN"
  const asOf = intel?.asOf ?? globalStudies?.asOf ?? wbQuery.data?.eventIntelligenceAsOfUtc?.slice(0, 10) ?? "-"

  const eventsList = useMemo<readonly SelectableEvent[]>(() => {
    const djksMap = extractDjksMap(intel?.impliedEventMoves)
    const gexMap = extractGexMap(gexData)
    const spots = intel?.latestSpots ?? {}
    const nowcastByKey = new Map((intel?.upcomingNowcasts ?? []).map((n) => [String(n.eventType ?? n.event_type ?? "").toUpperCase(), n]))
    const cotFallback = new Map<string, number>()
    for (const entry of Object.values(intel?.conditionalMatrix ?? {})) {
      for (const [sym, a] of Object.entries(entry.assets ?? {})) {
        if (num(a.latestCotZ) !== null && !cotFallback.has(sym)) cotFallback.set(sym, a.latestCotZ as number)
      }
    }
    const buildAsset = (
      sym: string,
      pooled: EventScenarioAssetInput["pooledSlice"],
      byRegime: EventScenarioAssetInput["byRegime"],
      cotZ: number | null,
      contRate: number | null
    ): EventScenarioAssetInput => {
      const dj = djksMap.get(sym.toUpperCase())
      const gx = gexMap.get(sym.toUpperCase())
      return {
        symbol: sym, spotPrice: num(spots[sym]) ?? null, pooledSlice: pooled ?? null, byRegime: byRegime ?? null,
        expectedAbsMovePct: dj?.expectedAbsMovePct ?? null, sigmaJPct: dj?.sigmaJPct ?? null,
        preEventIvPctl: dj?.preEventIvPctl ?? null, latestCotZ: cotZ ?? cotFallback.get(sym) ?? null,
        gexRegime: gx?.gexRegime ?? null, netGex: gx?.netGex ?? null, continuationRatePct: contRate
      }
    }

    const list: SelectableEvent[] = []
    for (const [fam, entry] of Object.entries(intel?.conditionalMatrix ?? {})) {
      const nc = nowcastByKey.get(fam.toUpperCase())
      const pair = US_LABELS[fam]
      const assets = Object.entries(entry.assets ?? {}).map(([sym, a]) =>
        buildAsset(sym, a.pooled ?? null, a.byRegime ?? null, num(a.latestCotZ), num(a.continuationVsFade?.continuationRatePct))
      )
      if (assets.length > 0) {
        list.push({
          key: `US:${fam}`, eventType: fam, label: pair ? (isId ? pair[0] : pair[1]) : fam, country: "US", region: "US",
          consensus: num(nc?.consensus), sigmaPit: num(nc?.sigmaPit),
          unit: nc?.unit ?? (fam === "NFP" ? "K" : fam.startsWith("ISM") ? "pts" : "%"),
          nowcastSkewZ: num(nc?.nowcastSkewZ ?? nc?.nowcast_skew_z), assets
        })
      }
    }
    for (const [fam, st] of Object.entries(globalStudies?.studies ?? {})) {
      const assets = Object.entries(st.assets ?? {}).map(([sym, a]) =>
        buildAsset(sym, a.pooled ?? null, a.byRegime ?? null, null, num(a.continuationRatePct ?? a.pooled?.continuationRatePct))
      )
      if (assets.length > 0) {
        list.push({
          key: `GLOBAL:${fam}`, eventType: fam, label: st.label || fam, country: st.country || "EU", region: "GLOBAL",
          consensus: null, sigmaPit: num(st.sigmaPit),
          unit: fam.includes("PMI") || fam.includes("IFO") || fam.includes("TANKAN") ? "pts" : "%",
          nowcastSkewZ: null, assets
        })
      }
    }
    return list
  }, [intel, globalStudies, gexData, isId])

  const [selectedKey, setSelectedKey] = useState<string>(initialEventKey ?? "US:CPI")
  const [sliderZ, setSliderZ] = useState<number | null>(null)
  const [rawPrintText, setRawPrintText] = useState<string>("")
  const [consensusInputText, setConsensusInputText] = useState<string>("")
  const [category, setCategory] = useState<CategoryKey>("ALL")

  const activeEvent = useMemo(() => eventsList.find((e) => e.key === selectedKey) ?? eventsList[0] ?? null, [eventsList, selectedKey])
  const effectiveConsensus = useMemo(() => {
    const p = rawPrintText.trim() !== "" && consensusInputText.trim() !== "" ? Number(consensusInputText) : null
    return p !== null && Number.isFinite(p) ? p : (activeEvent?.consensus ?? null)
  }, [rawPrintText, consensusInputText, activeEvent?.consensus])
  const rawPrintNum = useMemo(() => (rawPrintText.trim() === "" ? null : Number.isFinite(Number(rawPrintText)) ? Number(rawPrintText) : null), [rawPrintText])
  const hasSigmaPit = activeEvent?.sigmaPit !== null && activeEvent?.sigmaPit !== undefined && activeEvent.sigmaPit > 1e-12
  const computedRawZ = useMemo(() => (rawPrintNum === null || effectiveConsensus === null || !hasSigmaPit ? null : computeRawPrintToSurpriseZ(rawPrintNum, effectiveConsensus, activeEvent!.sigmaPit!)), [rawPrintNum, effectiveConsensus, hasSigmaPit, activeEvent?.sigmaPit])
  const effectiveCustomZ = computedRawZ !== null ? computedRawZ : sliderZ

  const scenarioResult = useMemo(() => {
    if (!activeEvent) return null
    return computeEventScenarioPlaybook({
      eventType: activeEvent.eventType, eventTitle: activeEvent.label, country: activeEvent.country,
      activeRegime, customZ: effectiveCustomZ, assets: activeEvent.assets
    })
  }, [activeEvent, activeRegime, effectiveCustomZ])

  const portfolioImpact = useMemo(() => (!scenarioResult || openPositions.length === 0 ? null : computePortfolioEventScenarioImpact(scenarioResult, openPositions)), [scenarioResult, openPositions])
  const filteredRows = useMemo(() => {
    const rows = scenarioResult?.rows ?? []
    if (category === "ALL") return rows
    if (category === "FX") return rows.filter((r) => FX_SET.has(r.canonicalSymbol))
    if (category === "METALS_ENERGY") return rows.filter((r) => METALS_ENERGY_SET.has(r.canonicalSymbol))
    if (category === "INDEX_CRYPTO") return rows.filter((r) => INDEX_CRYPTO_SET.has(r.canonicalSymbol))
    return rows.filter((r) => openCrmAssetSet.has(r.canonicalSymbol))
  }, [scenarioResult, category, openCrmAssetSet])

  const receipt = useMemo(
    () => (scenarioResult ? buildEventScenarioReceipt({ scenario: scenarioResult, portfolio: portfolioImpact, asOf, consensus: effectiveConsensus, sigmaPit: activeEvent?.sigmaPit ?? null, rawPrint: rawPrintNum, unit: activeEvent?.unit }) : null),
    [scenarioResult, portfolioImpact, asOf, effectiveConsensus, activeEvent, rawPrintNum]
  )

  const categoryOptions: readonly { readonly id: CategoryKey; readonly label: string }[] = [
    { id: "ALL", label: isId ? `Semua (${scenarioResult?.rows.length ?? 16})` : `All (${scenarioResult?.rows.length ?? 16})` },
    { id: "FX", label: "FX Majors 7" },
    { id: "METALS_ENERGY", label: isId ? "Logam & Energi" : "Metals & Energy" },
    { id: "INDEX_CRYPTO", label: isId ? "Indeks & Kripto" : "Indices & Crypto" },
    { id: "OPEN_CRM", label: `Open CRM (${openCrmAssetSet.size})` }
  ]

  return (
    <Card className="border-[var(--accent-phi)]/35">
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <CardTitle className="flex flex-wrap items-center gap-2">
              <Crosshair size={16} className="shrink-0 text-[var(--accent-phi)]" />
              <span>{isId ? "Playbook Skenario Pra-Event 1-Klik" : "1-Click Pre-Event Scenario Playbook"}</span>
              <Badge variant="phi" className="font-mono-num text-[10px]">{activeRegime}</Badge>
            </CardTitle>
            <CardDescription className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{isId ? "Simulasi sensitivitas lintas aset, target harga, pip FX, risiko vol & squeeze sebelum rilis." : "Cross-asset beta simulation, target prices, FX pips, vol pricing & squeeze flags ahead of release."}</span>
              <GlossaryTerm termKey="scenario_beta_regime" label={isId ? "β Rezim" : "Regime β"} />
              <GlossaryTerm termKey="vol_underpriced_ratio" label="DJKS Vol" />
              <GlossaryTerm termKey="cot_squeeze_asymmetry" label="COT Squeeze" />
              <GlossaryTerm termKey="nowcast_pit_skill" label="Nowcast PIT" />
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 [&_button]:min-h-[36px]">
            {receipt && <AuditMathButton onClick={() => openCalculationReceipt(receipt)} />}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[var(--semantic-warn)]/35 bg-[var(--semantic-warn)]/10 px-3 py-1.5 text-[11px]">
          <div className="flex items-center gap-2 font-semibold text-[var(--semantic-warn)]">
            <ShieldWarning size={14} className="shrink-0" />
            <span>{isId ? SCENARIO_PROBABILISTIC_BOUNDARY_ID : SCENARIO_PROBABILISTIC_BOUNDARY_EN}</span>
          </div>
          <span className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
            {isId ? "Sel rezim n < 5 otomatis fallback ke pooled & berlabel LOW_SAMPLE." : "Regime cells with n < 5 fall back transparently to pooled slope with LOW_SAMPLE disclosure."}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-3.5">
        {isPending ? (
          <div className="space-y-2.5"><Skeleton className="h-12 w-full" /><Skeleton className="h-44 w-full" /></div>
        ) : !activeEvent || !scenarioResult ? (
          <div className="rounded-[6px] border border-dashed border-border bg-secondary/20 px-4 py-6 text-center text-xs text-[var(--ink-secondary)]">
            {isId ? "Matriks skenario pra-event menunggu sinkronisasi data event intelligence." : "Pre-event scenario matrix is awaiting the latest event intelligence sync."}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-2.5 rounded-[6px] border border-border bg-secondary/25 p-3 lg:grid-cols-12">
              <div className="min-w-0 space-y-1 lg:col-span-4">
                <label htmlFor="scenario-event-select" className="font-mono-num flex items-center gap-1.5 text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                  <CurrencyFlagBadge currency={countryCurrency(activeEvent.country)} size="xs" />
                  <span>{isId ? "Pilih Event Makro (AS + G8/CN)" : "Select Macro Event (US + G8/CN)"}</span>
                </label>
                <select
                  id="scenario-event-select"
                  value={activeEvent.key}
                  onChange={(e) => { setSelectedKey(e.target.value); setRawPrintText(""); setConsensusInputText(""); setSliderZ(null) }}
                  className="font-mono-num min-h-[36px] w-full rounded-[4px] border border-border bg-card px-2.5 text-xs text-foreground"
                >
                  <optgroup label={isId ? "Amerika Serikat (US)" : "United States (US)"}>
                    {eventsList.filter((e) => e.region === "US").map((ev) => (
                      <option key={ev.key} value={ev.key}>[{ev.country}] {ev.label}</option>
                    ))}
                  </optgroup>
                  {eventsList.some((e) => e.region === "GLOBAL") && (
                    <optgroup label="Global G8 + CN">
                      {eventsList.filter((e) => e.region === "GLOBAL").map((ev) => (
                        <option key={ev.key} value={ev.key}>[{ev.country}] {ev.label}</option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              <div className="min-w-0 space-y-1 lg:col-span-4">
                <div className="font-mono-num flex items-center justify-between text-[10px] text-[var(--ink-muted)] uppercase">
                  <span className="inline-flex items-center gap-1"><SlidersHorizontal size={11} /> {isId ? "Slider Kejutan Kustom" : "Custom Surprise Slider"}</span>
                  <span className="font-semibold text-[var(--accent-phi)]">
                    {effectiveCustomZ !== null ? <>{formatSigned(effectiveCustomZ, 2)}<span className="normal-case">σ</span></> : <>Preset (±1.5<span className="normal-case">σ</span>)</>}
                  </span>
                </div>
                <input
                  type="range" min={-3} max={3} step={0.1}
                  aria-label={isId ? "Slider kejutan kustom sigma" : "Custom surprise sigma slider"}
                  value={effectiveCustomZ ?? 0}
                  onChange={(e) => { setRawPrintText(""); setSliderZ(Number(e.target.value)) }}
                  className="h-9 w-full cursor-pointer accent-[var(--accent-phi)]"
                />
              </div>

              <div className="min-w-0 space-y-1 lg:col-span-4">
                <div className="font-mono-num flex items-center justify-between text-[10px] text-[var(--ink-muted)] uppercase">
                  <span>{isId ? `Input Rilis Mentah (${activeEvent.unit})` : `Raw Print Input (${activeEvent.unit})`}</span>
                  {(sliderZ !== null || rawPrintText !== "") && (
                    <button type="button" onClick={() => { setSliderZ(null); setRawPrintText(""); setConsensusInputText("") }} className="cursor-pointer text-[10px] font-semibold text-[var(--accent-phi)] hover:underline">Reset</button>
                  )}
                </div>
                {hasSigmaPit ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number" step="0.01" inputMode="decimal"
                      aria-label={isId ? "Angka rilis aktual skenario" : "Scenario raw print value"}
                      placeholder={activeEvent.consensus !== null ? `${isId ? "Rilis" : "Print"} (Cons ${activeEvent.consensus})` : (isId ? "Angka rilis" : "Raw print")}
                      value={rawPrintText} onChange={(e) => setRawPrintText(e.target.value)}
                      className="font-mono-num min-h-[36px] w-full min-w-0 rounded-[4px] border border-border bg-card px-2 text-xs text-foreground"
                    />
                    {activeEvent.consensus === null && (
                      <input
                        type="number" step="0.01" inputMode="decimal"
                        aria-label={isId ? "Konsensus manual" : "Manual consensus"} placeholder="Cons"
                        value={consensusInputText} onChange={(e) => setConsensusInputText(e.target.value)}
                        className="font-mono-num min-h-[36px] w-24 shrink-0 rounded-[4px] border border-border bg-card px-2 text-xs text-foreground"
                      />
                    )}
                  </div>
                ) : (
                  <div className="font-mono-num flex min-h-[36px] items-center rounded-[4px] border border-dashed border-border bg-secondary/40 px-2.5 text-[10px] text-[var(--ink-secondary)]">
                    {isId ? "σ_PIT belum tersedia: gunakan slider Z langsung" : "σ_PIT unavailable: use direct Z slider"}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {categoryOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCategory(opt.id)}
                    className={cn(
                      "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2.5 py-1 text-[11px] font-medium transition-colors",
                      category === opt.id ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]" : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:text-foreground"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                σ_PIT: {hasSigmaPit && activeEvent.sigmaPit !== null ? formatNumber(activeEvent.sigmaPit, 3) : (isId ? "Belum tersedia" : "Unavailable")}
                {activeEvent.nowcastSkewZ !== null ? ` · Nowcast Skew ${formatSigned(activeEvent.nowcastSkewZ, 2)}σ` : ""}
              </div>
            </div>

            {portfolioImpact && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/20 px-3 py-2 text-xs">
                <div className="font-semibold text-foreground">
                  {isId ? `Dampak Buku Terbuka CRM (${portfolioImpact.hot.coveredPositions} posisi)` : `Open CRM Book Impact (${portfolioImpact.hot.coveredPositions} covered)`}
                </div>
                <div className="font-mono-num flex flex-wrap items-center gap-3 text-[11px]">
                  {[portfolioImpact.hot, portfolioImpact.inLine, portfolioImpact.cold, ...(portfolioImpact.custom ? [portfolioImpact.custom] : [])].map((b) => (
                    <span key={b.scenarioKey} className="inline-flex items-center gap-1">
                      <span className="text-[var(--ink-muted)]">{b.scenarioKey}:</span>
                      <span className="font-semibold" style={{ color: b.totalPnlUsd > 0 ? "var(--semantic-profit)" : b.totalPnlUsd < 0 ? "var(--semantic-loss)" : "var(--ink-secondary)" }}>
                        {formatSigned(b.totalPnlUsd, 0)}${b.totalPnlPctEquity !== null ? ` (${formatSigned(b.totalPnlPctEquity, 2)}%)` : ""}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {filteredRows.length === 0 ? (
              <div className="rounded-[6px] border border-dashed border-border px-4 py-5 text-center text-xs text-[var(--ink-muted)]">
                {category === "OPEN_CRM" ? (isId ? "Belum ada posisi terbuka CRM yang tercakup pada event ini." : "No open CRM positions are covered by this event.") : (isId ? "Tidak ada aset pada filter kategori ini." : "No assets match this category filter.")}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-[6px] border border-border">
                <table className="w-full min-w-[740px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="font-mono-num border-b border-border bg-secondary/50 text-[10px] text-[var(--ink-muted)] uppercase">
                      <th className="px-2.5 py-2">{isId ? <>Aset &amp; Sumber <span className="normal-case">β</span></> : <>Asset &amp; <span className="normal-case">β</span> Source</>}</th>
                      <th className="px-2.5 py-2 text-right">Spot / DJKS</th>
                      <th className="px-2.5 py-2 text-right">Hot (+1.5<span className="normal-case">σ</span>)</th>
                      <th className="px-2.5 py-2 text-right">In-Line (0<span className="normal-case">σ</span>)</th>
                      <th className="px-2.5 py-2 text-right">Cold (-1.5<span className="normal-case">σ</span>)</th>
                      {scenarioResult.customZ !== null && <th className="px-2.5 py-2 text-right text-[var(--accent-phi)]">Custom ({formatSigned(scenarioResult.customZ, 2)}<span className="normal-case">σ</span>)</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {filteredRows.map((row) => {
                      const action = resolveEventStudyAssetAction(row.symbol)
                      return (
                        <tr key={row.symbol} className="hover:bg-secondary/25">
                          <td className="px-2.5 py-2 align-top">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {row.isFx && <CurrencyPairFlag symbol={row.canonicalSymbol} size="xs" />}
                              <button type="button" onClick={() => action.kind === "deep_dive" ? openAssetDeepDive(action.symbol) : openSeriesProvenance(action.seriesId)} className="font-mono-num cursor-pointer text-xs font-semibold text-foreground hover:text-[var(--accent-phi)] hover:underline">
                                {row.symbol}
                              </button>
                              {row.slopeSource === "POOLED_FALLBACK" && <Badge variant="outline" className="text-[9px]">POOLED_FALLBACK</Badge>}
                              {row.lowSample && <Badge variant="warn" className="text-[9px]">LOW_SAMPLE</Badge>}
                            </div>
                            <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
                              β {row.slopeUsed !== null ? `${formatSigned(row.slopeUsed, 2)}%/σ` : "-"} · n={row.sampleN}
                              {row.latestCotZ !== null ? ` · COT ${formatSigned(row.latestCotZ, 1)}σ` : ""}
                            </div>
                          </td>
                          <td className="font-mono-num px-2.5 py-2 text-right align-top whitespace-nowrap">
                            <div className="text-foreground">{fmtPrice(row.spotPrice, row.isFx, row.canonicalSymbol)}</div>
                            <div className="text-[10px] text-[var(--ink-muted)]">{row.expectedAbsMovePct !== null ? `±${formatNumber(row.expectedAbsMovePct, 2)}%` : "DJKS -"}</div>
                          </td>
                          <OutcomeCell outcome={row.hot} isFx={row.isFx} sym={row.canonicalSymbol} isId={isId} />
                          <OutcomeCell outcome={row.inLine} isFx={row.isFx} sym={row.canonicalSymbol} isId={isId} />
                          <OutcomeCell outcome={row.cold} isFx={row.isFx} sym={row.canonicalSymbol} isId={isId} />
                          {row.custom && <OutcomeCell outcome={row.custom} isFx={row.isFx} sym={row.canonicalSymbol} isId={isId} />}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
