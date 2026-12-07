import { useMemo, useState } from "react"
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine
} from "recharts"
import { BookOpen } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { buildChinaCreditImpulseReceipt } from "@/lib/auditReceipts"
import { AuditExportMenu, AuditMathButton } from "@/components/AuditExportMenu"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import {
  fmtFixed,
  fmtSigned,
  humanizeCode,
  isNum,
  useMacroExpansionData
} from "./useMacroExpansionData"
import { MacroI101ChinaPulseTab } from "./MacroI101ChinaPulseTab"
import { MacroI101RealLeadsTab } from "./MacroI101RealLeadsTab"

type ImpulseTab = "esi" | "china" | "leads"
type EsiRegionGroup = "all" | "g8" | "asia_em" | "europe"

const ESI_COUNTRIES = [
  "US",
  "EU",
  "GB",
  "JP",
  "AU",
  "CN",
  "CA",
  "CH",
  "NZ",
  "ID",
  "IN",
  "KR",
  "SG",
  "BR",
  "MX",
  "ZA",
  "TR",
  "FR",
  "IT",
  "ES",
  "SE",
  "NO"
] as const

const COUNTRY_META: Readonly<
  Record<string, { readonly en: string; readonly id: string; readonly group: Exclude<EsiRegionGroup, "all"> }>
> = {
  US: { en: "United States", id: "Amerika Serikat", group: "g8" },
  EU: { en: "Euro Area", id: "Zona Euro", group: "g8" },
  GB: { en: "United Kingdom", id: "Inggris", group: "g8" },
  JP: { en: "Japan", id: "Jepang", group: "g8" },
  AU: { en: "Australia", id: "Australia", group: "g8" },
  CN: { en: "China", id: "Tiongkok", group: "g8" },
  CA: { en: "Canada", id: "Kanada", group: "g8" },
  CH: { en: "Switzerland", id: "Swiss", group: "g8" },
  NZ: { en: "New Zealand", id: "Selandia Baru", group: "g8" },
  ID: { en: "Indonesia", id: "Indonesia", group: "asia_em" },
  IN: { en: "India", id: "India", group: "asia_em" },
  KR: { en: "South Korea", id: "Korea Selatan", group: "asia_em" },
  SG: { en: "Singapore", id: "Singapura", group: "asia_em" },
  BR: { en: "Brazil", id: "Brasil", group: "asia_em" },
  MX: { en: "Mexico", id: "Meksiko", group: "asia_em" },
  ZA: { en: "South Africa", id: "Afrika Selatan", group: "asia_em" },
  TR: { en: "Turkey", id: "Turki", group: "asia_em" },
  FR: { en: "France", id: "Prancis", group: "europe" },
  IT: { en: "Italy", id: "Italia", group: "europe" },
  ES: { en: "Spain", id: "Spanyol", group: "europe" },
  SE: { en: "Sweden", id: "Swedia", group: "europe" },
  NO: { en: "Norway", id: "Norwegia", group: "europe" }
}

function esiToneColor(v: number | null | undefined, muted = false): string {
  if (muted || !isNum(v) || Math.abs(v) < 0.05) return "var(--ink-secondary)"
  return v > 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"
}

function mfgToneColor(v: number | null | undefined): string {
  if (!isNum(v) || Math.abs(v) < 0.5) return "var(--ink-secondary)"
  return v > 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"
}

function isLowConfidenceRow(
  row: { readonly confidence?: string | null; readonly nReleases?: number | null } | null | undefined
): boolean {
  if (!row) return false
  if (typeof row.confidence === "string" && /low|thin/i.test(row.confidence)) return true
  if (isNum(row.nReleases) && row.nReleases <= 2) return true
  return false
}

function spreadBadgeVariant(v: number | null | undefined): "profit" | "loss" | "outline" {
  if (!isNum(v)) return "outline"
  if (v >= 0.25) return "profit"
  if (v <= -0.25) return "loss"
  return "outline"
}

interface MacroI101GlobalImpulseCardProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

export function MacroI101GlobalImpulseCard({
  isId,
  deepBundles,
  asOfUtc
}: MacroI101GlobalImpulseCardProps) {
  const { theme, openSeriesProvenance, openGlossary } = useTerminal()
  const palette = useChartPalette(theme)
  const { paid, free, asOfUtc: expAsOf, isLoading } = useMacroExpansionData(deepBundles)

  const [tab, setTab] = useState<ImpulseTab>("esi")
  const [regionGroup, setRegionGroup] = useState<EsiRegionGroup>("all")
  const [selectedCountry, setSelectedCountry] = useState<string>("EU")

  const esi = paid?.multiCountryEsi ?? null
  const chinaPmi = paid?.chinaPmiTsf ?? null
  const creditImpulse = free?.chinaCreditImpulse ?? null
  const oecdCli = free?.oecdCliDiffusion ?? null
  const cfets = free?.cfetsCnyFix ?? null
  const regionalFed = free?.regionalFedMfg5 ?? null
  const fredAdd = free?.fredMacroAdditions ?? null
  const zori = free?.zillowZori ?? null
  const ecbEwt = free?.ecbWageTracker ?? null
  const chinaCreditReceipt = useMemo(
    () =>
      creditImpulse?.latest
        ? buildChinaCreditImpulseReceipt({
            asOf: creditImpulse.latest.ts ?? creditImpulse.asOf ?? expAsOf ?? asOfUtc ?? "—",
            unit: creditImpulse.unit,
            method: creditImpulse.method,
            latest: creditImpulse.latest,
            history: creditImpulse.history
          })
        : null,
    [creditImpulse, expAsOf, asOfUtc]
  )

  const availableCountries = useMemo(() => {
    const map = esi?.countries ?? {}
    return ESI_COUNTRIES.filter((cc) => map[cc] !== undefined)
  }, [esi?.countries])

  const filteredCountries = useMemo(() => {
    const list = availableCountries.length > 0 ? availableCountries : [...ESI_COUNTRIES]
    if (regionGroup === "all") return list
    return list.filter((cc) => COUNTRY_META[cc]?.group === regionGroup)
  }, [availableCountries, regionGroup])

  const visibleSpreadKeys = useMemo(() => {
    const targetSet = new Set<string>(filteredCountries)
    return ESI_COUNTRIES.filter((cc) => cc !== "US" && (regionGroup === "all" || targetSet.has(cc))).map(
      (cc) => `US_MINUS_${cc}`
    )
  }, [filteredCountries, regionGroup])

  const activeCountry =
    availableCountries.includes(selectedCountry as (typeof ESI_COUNTRIES)[number])
      ? selectedCountry
      : (availableCountries.find((c) => c !== "US") ?? availableCountries[0] ?? "US")

  const esiChartData = useMemo(() => {
    const usHist = esi?.countries?.US?.history ?? []
    const selHist = esi?.countries?.[activeCountry]?.history ?? []
    const usMap = new Map(usHist.map((p) => [p.ts, p.value]))
    const selMap = new Map(selHist.map((p) => [p.ts, p.value]))
    const dates = Array.from(new Set([...usMap.keys(), ...selMap.keys()])).sort().slice(-60)
    return dates.map((ts) => ({
      ts,
      us: usMap.get(ts) ?? null,
      peer: activeCountry !== "US" ? (selMap.get(ts) ?? null) : null
    }))
  }, [esi?.countries, activeCountry])

  const hasAny = Boolean(
    availableCountries.length > 0 ||
      creditImpulse?.latest ||
      oecdCli?.latestDiffusionPct !== undefined ||
      cfets?.latestFix !== undefined ||
      regionalFed?.latestComposite !== undefined ||
      (fredAdd?.series?.length ?? 0) > 0 ||
      zori?.latestUsd !== undefined ||
      ecbEwt?.realizedLatest
  )

  return (
    <FunnelPanel
      title={
        isId
          ? "Impuls Makro Global · Multi-Negara ESI, Kredit/PMI Tiongkok, CFETS, 5-Fed Mfg, ZORI & ECB EWT"
          : "Global Macro Impulse · Multi-Country ESI, China Credit/PMI, CFETS, 5-Fed Mfg, ZORI & ECB EWT"
      }
      stage="MAIN"
      glossaryKey={
        tab === "china"
          ? "biggs_credit_impulse"
          : tab === "leads"
            ? "inflation_pipeline"
            : "relative_esi_spread"
      }
      asOfUtc={expAsOf ?? asOfUtc}
      headerRight={
        <div className="flex flex-wrap items-center gap-1">
          {chinaCreditReceipt && <AuditMathButton receipt={chinaCreditReceipt} />}
          {creditImpulse?.latest && (
            <AuditExportMenu
              title="China Credit Impulse (Biggs-Mayer-Pick 2010)"
              formula="CI_4Q,t = (C_t - C_{t-4})/Y_t - (C_{t-4} - C_{t-8})/Y_{t-4} (% GDP)"
              csvFilename="arkwatch-china-credit-impulse.csv"
              csvHeaders={["ts", "exact_impulse_pct_gdp", "ratio_proxy_pp"]}
              csvRows={(creditImpulse.history ?? []).map((h) => [
                h.ts,
                h.exactImpulsePctGdp ?? h.value,
                h.ratioProxyPp
              ])}
              seriesIds={[
                "GLOBAL:BIS_CN_PRIVATE_CREDIT_XDC",
                "GLOBAL:BIS_CN_PRIVATE_CREDIT_GDP",
                "DIY:CN_CREDIT_IMPULSE_GDP_PCT"
              ]}
            />
          )}
          {(
            [
              { id: "esi", en: "Multi-ESI", idLbl: "Multi-ESI" },
              { id: "china", en: "China & CLI", idLbl: "Tiongkok & CLI" },
              { id: "leads", en: "US/EU Leads", idLbl: "Lead AS/EU" }
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className="font-mono-num min-h-6 cursor-pointer rounded-[4px] border px-2 py-0.5 text-[10px] uppercase transition-colors"
              style={{
                background: tab === item.id ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                color: tab === item.id ? "var(--accent-phi)" : "var(--ink-secondary)",
                borderColor: tab === item.id ? "var(--accent-phi)" : "var(--border-subtle)"
              }}
            >
              {isId ? item.idLbl : item.en}
            </button>
          ))}
        </div>
      }
      beginnerSummary={
        isId
          ? "Memantau kejutan data ekonomi lintas 22 negara (ESI), impuls kredit Tiongkok, dan indikator pendahulu manufaktur/sewa/upah. Nilai positif berarti data aktual mengalahkan konsensus ekonom; negara dengan sampel rilis kecil (≤2) ditandai netral."
          : "Tracks economic surprises across 22 economies (ESI), China credit impulse, and regional manufacturing, rent, and wage leads. Positive readings beat consensus; low-confidence countries (≤2 releases) are muted to avoid noisy signals."
      }
    >
      {isLoading ? (
        <div className="hairline-subtle flex h-36 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId ? "Memuat bundel impuls makro global..." : "Loading global macro impulse bundle..."}
        </div>
      ) : !hasAny ? (
        <div className="hairline-subtle flex h-36 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId ? "Menunggu snapshot impuls makro global I-101." : "Awaiting I-101 global macro impulse snapshot."}
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <button
              type="button"
              onClick={() => openSeriesProvenance("ESI:US_MINUS_EU")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="text-[10px] text-[var(--ink-muted)]">ESI US−EU</div>
              <div
                className="font-mono-num mt-0.5 text-sm font-semibold"
                style={{ color: esiToneColor(esi?.spreads?.US_MINUS_EU?.value) }}
              >
                {fmtSigned(esi?.spreads?.US_MINUS_EU?.value, 2, "σ")}
              </div>
              <div className="font-mono-num mt-0.5 text-[9px] text-[var(--ink-muted)]">
                {esi?.asOf ?? "—"}
              </div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance("DIY:CN_CREDIT_IMPULSE_GDP_PCT")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="text-[10px] text-[var(--ink-muted)]">CN Credit Imp.</div>
              <div
                className="font-mono-num mt-0.5 text-sm font-semibold"
                style={{ color: esiToneColor(creditImpulse?.latest?.value) }}
              >
                {fmtSigned(creditImpulse?.latest?.value, 2, "%")}
              </div>
              <div className="font-mono-num mt-0.5 text-[9px] text-[var(--ink-muted)]">
                {creditImpulse?.latest?.ts ?? creditImpulse?.asOf ?? "—"}
              </div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance("DIY:OECD_CLI_DIFFUSION_PCT")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="text-[10px] text-[var(--ink-muted)]">OECD CLI 3M↑</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                {fmtFixed(oecdCli?.latestDiffusionPct, 0, "%")}
              </div>
              <div className="font-mono-num mt-0.5 text-[9px] text-[var(--ink-muted)]">
                {oecdCli?.asOf ?? "—"}
              </div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance("DIY:REGIONAL_FED_MFG_5")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="text-[10px] text-[var(--ink-muted)]">5-Fed Mfg (Idx)</div>
              <div
                className="font-mono-num mt-0.5 text-sm font-semibold"
                style={{ color: mfgToneColor(regionalFed?.latestComposite) }}
              >
                {fmtSigned(regionalFed?.latestComposite, 1)}
              </div>
              <div className="font-mono-num mt-0.5 text-[9px] text-[var(--ink-muted)]">
                {regionalFed?.asOf ?? "—"}
              </div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance("ZILLOW:US_ZORI_YOY_PCT")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="text-[10px] text-[var(--ink-muted)]">Zillow ZORI YoY</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                {fmtFixed(zori?.yoyPct, 2, "%")}
              </div>
              <div className="font-mono-num mt-0.5 text-[9px] text-[var(--ink-muted)]">
                {zori?.asOf ?? "—"}
              </div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance("ECB:EWT_INWS_YOY")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="text-[10px] text-[var(--ink-muted)]">ECB EWT Real.</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--accent-phi)]">
                {fmtFixed(ecbEwt?.realizedLatest?.inws, 2, "%")}
              </div>
              <div className="font-mono-num mt-0.5 text-[9px] text-[var(--ink-muted)]">
                {ecbEwt?.realizedLatest?.ts ?? ecbEwt?.asOf ?? "—"}
              </div>
            </button>
          </div>

          {tab === "esi" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    {isId
                      ? `Relative ESI Spreads (AS vs ${availableCountries.filter((c) => c !== "US").length} Rekan Global)`
                      : `Relative ESI Spreads (US vs ${availableCountries.filter((c) => c !== "US").length} Global Peers)`}
                  </span>
                  <button
                    type="button"
                    onClick={() => openGlossary("relative_esi_spread")}
                    aria-label={isId ? "Buka glosarium Relative ESI Spread" : "Open Relative ESI Spread glossary"}
                    className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[4px] text-[var(--accent-phi)] hover:bg-secondary"
                  >
                    <BookOpen size={12} aria-hidden="true" />
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { id: "all", en: "All", idLbl: "Semua" },
                      { id: "g8", en: "G8 + CN", idLbl: "G8 + CN" },
                      { id: "asia_em", en: "Asia & EM", idLbl: "Asia & EM" },
                      { id: "europe", en: "Europe", idLbl: "Eropa" }
                    ] as const
                  ).map((g) => {
                    const cnt =
                      g.id === "all"
                        ? availableCountries.length
                        : availableCountries.filter((c) => COUNTRY_META[c]?.group === g.id).length
                    const isActive = regionGroup === g.id
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setRegionGroup(g.id)}
                        className="font-mono-num min-h-6 cursor-pointer rounded-[4px] border px-2 py-0.5 text-[10px] transition-colors"
                        style={{
                          background: isActive ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                          color: isActive ? "var(--accent-phi)" : "var(--ink-secondary)",
                          borderColor: isActive ? "var(--accent-phi)" : "var(--border-subtle)"
                        }}
                      >
                        {isId ? g.idLbl : g.en} ({cnt})
                      </button>
                    )
                  })}
                  {esi?.asOf && <span className="font-mono-num ml-1 text-[10px] text-[var(--ink-muted)]">{esi.asOf}</span>}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {visibleSpreadKeys.map((spKey) => {
                  const sp = esi?.spreads?.[spKey]
                  if (!sp) return null
                  const label = spKey.replace("US_MINUS_", "US−")
                  return (
                    <button
                      key={spKey}
                      type="button"
                      onClick={() => openSeriesProvenance(`ESI:${spKey}`)}
                      className="cursor-pointer rounded-[4px] border border-border bg-secondary px-2.5 py-1.5 text-left hover:border-[var(--accent-phi)]"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono-num text-[10px] font-semibold text-foreground">{label}</span>
                        <Badge variant={spreadBadgeVariant(sp.value)} className="normal-case">
                          <span className="normal-case">{fmtSigned(sp.value, 2, "σ")}</span>
                        </Badge>
                      </div>
                    </button>
                  )
                })}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {filteredCountries.map((cc) => {
                  const row = esi?.countries?.[cc]
                  const active = activeCountry === cc
                  const nm = COUNTRY_META[cc]
                  const lowConf = isLowConfidenceRow(row)
                  return (
                    <div
                      key={cc}
                      className="rounded-[4px] border bg-secondary p-2.5 transition-colors"
                      style={{
                        borderColor: active ? "var(--accent-phi)" : "var(--border-subtle)",
                        opacity: lowConf ? 0.78 : 1
                      }}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedCountry(cc)}
                          className="cursor-pointer truncate font-mono-num text-[11px] font-semibold text-foreground hover:text-[var(--accent-phi)]"
                        >
                          {cc} · {nm ? (isId ? nm.id : nm.en) : cc}
                        </button>
                        {lowConf ? (
                          <Badge variant="outline">
                            {isId ? "Sampel Kecil" : "Low Conf"}
                          </Badge>
                        ) : row?.state ? (
                          <Badge variant={spreadBadgeVariant(row.value)}>
                            {humanizeCode(row.state)}
                          </Badge>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() => openSeriesProvenance(`ESI:${cc}`)}
                        className="mt-1.5 block w-full cursor-pointer text-left"
                      >
                        <div
                          className="font-mono-num text-lg font-semibold"
                          style={{ color: esiToneColor(row?.value, lowConf) }}
                        >
                          {fmtSigned(row?.value, 2, "σ")}
                        </div>
                        <div className="font-mono-num mt-0.5 text-[9px] text-[var(--ink-muted)]">
                          ESI:{cc}
                          {isNum(row?.nReleases) ? ` · n=${row.nReleases}` : ""}
                          {row?.asOf ? ` · ${row.asOf}` : ""}
                        </div>
                      </button>
                    </div>
                  )
                })}
              </div>

              {esiChartData.length >= 2 && (
                <div className="rounded-[4px] border border-border bg-secondary/40 p-3">
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                      {activeCountry === "US"
                        ? "ESI US (60D)"
                        : `ESI US vs ${activeCountry} (60D)`}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {availableCountries
                        .filter((c) => c !== "US")
                        .map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setSelectedCountry(c)}
                            className="font-mono-num cursor-pointer rounded-[3px] px-1.5 py-0.5 text-[10px]"
                            style={{
                              background: activeCountry === c ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                              color: activeCountry === c ? "var(--accent-phi)" : "var(--ink-secondary)"
                            }}
                          >
                            {c}
                          </button>
                        ))}
                    </div>
                  </div>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={esiChartData} margin={{ left: 0, right: 10, top: 4, bottom: 0 }}>
                        <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                        <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                        <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={36} />
                        <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                        <Legend wrapperStyle={{ fontSize: 10 }} />
                        <ReferenceLine y={0} stroke="var(--border-strong)" />
                        <Line type="monotone" dataKey="us" name="ESI US (σ)" stroke={palette.gold} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                        {activeCountry !== "US" && (
                          <Line type="monotone" dataKey="peer" name={`ESI ${activeCountry} (σ)`} stroke={palette.blue} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                        )}
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "china" && (
            <MacroI101ChinaPulseTab
              isId={isId}
              creditImpulse={creditImpulse}
              chinaPmiTsf={chinaPmi}
              oecdCli={oecdCli}
              cfets={cfets}
            />
          )}

          {tab === "leads" && (
            <MacroI101RealLeadsTab
              isId={isId}
              regionalFed={regionalFed}
              fredAdd={fredAdd}
              zori={zori}
              ecbEwt={ecbEwt}
            />
          )}
        </div>
      )}
    </FunnelPanel>
  )
}
