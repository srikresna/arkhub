export type VerdictLang = "id" | "en"
export type VerdictFreq = "D" | "W" | "M" | "Q"
export type VerdictSeverity = "calm" | "watch" | "stress" | "opportunity"
export type MetricPolarity = "higher_tighter" | "higher_looser" | "neutral"

export interface VerdictSimulationMeta {
  readonly isCustom: boolean
  readonly baselineValue?: string | null
  readonly presetLabel: string
  readonly riskGateOverridden?: boolean
}

export interface VerdictInput {
  readonly metricId: string
  readonly lang: VerdictLang
  readonly value: number | null
  readonly unit: string
  readonly asOf: string | null
  readonly freq: VerdictFreq
  readonly delta: number | null
  readonly deltaWindowLabel: string
  readonly zScore?: number | null
  readonly percentile?: number | null
  readonly state?: string | null
  readonly nObs?: number | null
  readonly minObsWindow?: number | null
  readonly nowUtc?: string | null
  readonly label?: string | null
  readonly block?: string | null
  readonly polarity?: MetricPolarity | null
  readonly simulationMeta?: VerdictSimulationMeta | null
  readonly extra?: Readonly<Record<string, unknown>> | null
}

export interface LiveVerdict {
  readonly headline: string
  readonly severity: VerdictSeverity
  readonly staleWarning: string | null
  readonly simulationNote: string | null
  readonly minObsNote: string | null
  readonly tier: "A" | "B"
  readonly watchNextId: string
  readonly watchNextEn: string
}

export type WatchVerdictOutput = LiveVerdict

export const FREQ_STALENESS_SLA_DAYS: Readonly<Record<VerdictFreq, number>> = {
  D: 7,
  W: 18,
  M: 80,
  Q: 200
}

export function checkMetricStaleness(
  asOf: string | null,
  freq: VerdictFreq,
  lang: VerdictLang,
  nowUtc?: string | null
): { readonly isStale: boolean; readonly ageDays: number | null; readonly warning: string | null } {
  if (!asOf) {
    return { isStale: false, ageDays: null, warning: null }
  }
  const isoDay = asOf.slice(0, 10)
  const parsedAsOf = Date.parse(`${isoDay}T00:00:00Z`)
  if (!Number.isFinite(parsedAsOf)) {
    return { isStale: false, ageDays: null, warning: null }
  }
  const refMs = nowUtc ? Date.parse(nowUtc) : Date.now()
  if (!Number.isFinite(refMs)) {
    return { isStale: false, ageDays: null, warning: null }
  }
  const ageDays = Math.max(0, Math.floor((refMs - parsedAsOf) / 86_400_000))
  const sla = FREQ_STALENESS_SLA_DAYS[freq] ?? 7
  if (ageDays <= sla) {
    return { isStale: false, ageDays, warning: null }
  }
  const warning =
    lang === "id"
      ? `Data terakhir ${isoDay} (tertunda ${ageDays} hari, melampaui batas ${sla} hari).`
      : `Last observation ${isoDay} (delayed ${ageDays} days, exceeding ${sla}-day SLA).`
  return { isStale: true, ageDays, warning }
}

function isMinObsInsufficient(nObs?: number | null, minObsWindow?: number | null): boolean {
  if (nObs === null || nObs === undefined || minObsWindow === null || minObsWindow === undefined) {
    return false
  }
  if (!Number.isFinite(nObs) || !Number.isFinite(minObsWindow) || minObsWindow <= 0) {
    return false
  }
  return nObs < Math.floor(minObsWindow * 0.8)
}

function fmtNum(value: number, digits: number, lang: VerdictLang): string {
  const fixed = value.toFixed(digits)
  return lang === "id" ? fixed.replace(".", ",") : fixed
}

function fmtSigned(value: number, digits: number, lang: VerdictLang): string {
  const s = fmtNum(Math.abs(value), digits, lang)
  return value >= 0 ? `+${s}` : `−${s}`
}

function fmtUnitValue(value: number, unit: string, lang: VerdictLang): string {
  const u = (unit || "").trim().toLowerCase()
  if (u === "%" || u === "pct" || u === "percent") {
    return `${fmtNum(value, 2, lang)}%`
  }
  if (u === "bp" || u === "bps") {
    return `${fmtSigned(value, 1, lang)} bp`
  }
  if (u === "pp") {
    return `${fmtSigned(value, 2, lang)} pp`
  }
  if (u === "usd_t" || u === "$t") {
    return `$${fmtNum(value, 2, lang)}T`
  }
  if (u === "usd_b" || u === "$b") {
    return `$${fmtNum(value, 1, lang)}B`
  }
  if (u === "usd_m" || u === "$m" || u === "musd") {
    return `$${fmtSigned(value, 1, lang)}M`
  }
  if (u === "price" || u === "usd") {
    const digits = Math.abs(value) >= 100 ? 0 : Math.abs(value) >= 10 ? 2 : 4
    return `$${fmtNum(value, digits, lang)}`
  }
  if (u === "k" || u === "thousands") {
    return `${fmtNum(value, 0, lang)}K`
  }
  if (u === "ratio" || u === "x") {
    return `${fmtNum(value, 2, lang)}×`
  }
  if (u === "z" || u === "sigma") {
    return `${fmtSigned(value, 2, lang)}σ`
  }
  if (u === "index" || u === "pts" || u === "score" || u === "") {
    return fmtNum(value, Math.abs(value) >= 100 ? 1 : 2, lang)
  }
  return `${fmtNum(value, 2, lang)} ${unit}`
}

function fmtDeltaClause(
  delta: number | null,
  unit: string,
  windowLabel: string,
  lang: VerdictLang,
  asBpsFromPct = false
): string {
  if (delta === null || !Number.isFinite(delta)) return ""
  const w = windowLabel || (lang === "id" ? "20h" : "20d")
  if (asBpsFromPct) {
    const bp = Math.round(delta * 100)
    const dir =
      bp > 0
        ? lang === "id"
          ? "naik"
          : "up"
        : bp < 0
          ? lang === "id"
            ? "turun"
            : "down"
          : lang === "id"
            ? "datar"
            : "flat"
    if (bp === 0) {
      return lang === "id" ? `datar dalam ${w}` : `flat over ${w}`
    }
    return lang === "id"
      ? `${dir} ${fmtSigned(bp, 0, lang)} bp dalam ${w}`
      : `${dir} ${fmtSigned(bp, 0, lang)} bp over ${w}`
  }
  const u = (unit || "").trim().toLowerCase()
  const absD = Math.abs(delta)
  const dir =
    delta > 0
      ? lang === "id"
        ? "naik"
        : "up"
      : delta < 0
        ? lang === "id"
          ? "turun"
          : "down"
        : lang === "id"
          ? "datar"
          : "flat"
  if (absD < 1e-9) {
    return lang === "id" ? `datar dalam ${w}` : `flat over ${w}`
  }
  let formatted: string
  if (u === "bp" || u === "bps") {
    formatted = `${fmtSigned(delta, 1, lang)} bp`
  } else if (u === "%" || u === "pct" || u === "percent") {
    formatted = `${fmtSigned(delta, 2, lang)}%`
  } else if (u === "pp") {
    formatted = `${fmtSigned(delta, 2, lang)} pp`
  } else if (u === "usd_b" || u === "$b") {
    formatted = `${fmtSigned(delta, 0, lang)}B`
  } else if (u === "usd_m" || u === "$m" || u === "musd") {
    formatted = `${fmtSigned(delta, 1, lang)}M`
  } else if (u === "k" || u === "thousands") {
    formatted = `${fmtSigned(delta, 0, lang)}K`
  } else {
    formatted = fmtSigned(delta, absD >= 10 ? 1 : 2, lang)
  }
  return lang === "id" ? `${dir} ${formatted} dalam ${w}` : `${dir} ${formatted} over ${w}`
}

function fmtBandClause(
  percentile: number | null | undefined,
  zScore: number | null | undefined,
  allowStats: boolean,
  lang: VerdictLang
): string {
  if (!allowStats) return ""
  if (percentile !== null && percentile !== undefined && Number.isFinite(percentile)) {
    const p = Math.round(percentile)
    return lang === "id" ? `persentil ke-${p}` : `${ordinalEn(p)} percentile`
  }
  if (zScore !== null && zScore !== undefined && Number.isFinite(zScore)) {
    return `z ${fmtSigned(zScore, 2, lang)}σ`
  }
  return ""
}

function ordinalEn(n: number): string {
  const mod100 = n % 100
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`
  const mod10 = n % 10
  if (mod10 === 1) return `${n}st`
  if (mod10 === 2) return `${n}nd`
  if (mod10 === 3) return `${n}rd`
  return `${n}th`
}

function joinParens(parts: readonly string[]): string {
  const clean = parts.filter((p) => p.length > 0)
  return clean.length > 0 ? ` (${clean.join(", ")})` : ""
}

function strExtra(extra: Readonly<Record<string, unknown>> | null | undefined, key: string): string | null {
  if (!extra) return null
  const val = extra[key]
  return typeof val === "string" && val.trim().length > 0 ? val.trim() : null
}

function numExtra(extra: Readonly<Record<string, unknown>> | null | undefined, key: string): number | null {
  if (!extra) return null
  const val = extra[key]
  return typeof val === "number" && Number.isFinite(val) ? val : null
}

function boolExtra(extra: Readonly<Record<string, unknown>> | null | undefined, key: string): boolean {
  if (!extra) return false
  return extra[key] === true
}

function buildSimulationNote(
  meta: VerdictSimulationMeta | null | undefined,
  lang: VerdictLang
): string | null {
  if (!meta) return null
  if (!meta.isCustom && !meta.riskGateOverridden) return null
  const basePart = meta.baselineValue
    ? lang === "id"
      ? ` · baseline terkalibrasi: ${meta.baselineValue}`
      : ` · calibrated baseline: ${meta.baselineValue}`
    : ""
  const gatePart = meta.riskGateOverridden
    ? lang === "id"
      ? " · Gerbang Risiko PIT Dinonaktifkan"
      : " · PIT Risk Gate Overridden"
    : ""
  return lang === "id"
    ? `Simulasi ${meta.presetLabel}${basePart}${gatePart}`
    : `Simulation ${meta.presetLabel}${basePart}${gatePart}`
}

type TierARule = (
  input: VerdictInput,
  ctx: {
    readonly allowStats: boolean
    readonly isStale: boolean
  }
) => {
  readonly headline: string
  readonly severity: VerdictSeverity
  readonly watchNextId: string
  readonly watchNextEn: string
}

function normalizeMetricKey(metricId: string): string {
  const raw = metricId.trim().toUpperCase()
  const aliases: Record<string, string> = {
    MACRO_REGIME: "MACRO_REGIME",
    MACRO_OVERVIEW: "MACRO_REGIME",
    REGIME: "MACRO_REGIME",
    ASSET_IMPACT: "ASSET_IMPACT",
    "FRED:DFII10": "DFII10",
    DFII10: "DFII10",
    REAL_YIELD_10Y: "DFII10",
    "FRED:DGS2": "DGS2",
    DGS2: "DGS2",
    "FRED:T10Y3M": "YIELD_CURVE",
    T10Y3M: "YIELD_CURVE",
    "YC:2S10S": "YIELD_CURVE",
    "2S10S": "YIELD_CURVE",
    YIELD_CURVE: "YIELD_CURVE",
    "FRED:PCEPILFE": "INFLATION_CORE",
    "FRED:CPIAUCSL": "INFLATION_CORE",
    "NYFED:MCT": "INFLATION_CORE",
    "FRED:DALLAS_TRIM_12M": "INFLATION_CORE",
    PCEPILFE: "INFLATION_CORE",
    CPIAUCSL: "INFLATION_CORE",
    "FRED:CFNAIMA3": "CFNAI",
    CFNAIMA3: "CFNAI",
    CFNAI: "CFNAI",
    "FRED:SAHMREALTIME": "SAHM",
    SAHMREALTIME: "SAHM",
    SAHM: "SAHM",
    "FRED:ICSA": "JOBLESS_CLAIMS",
    "FRED:CCSA": "JOBLESS_CLAIMS",
    ICSA: "JOBLESS_CLAIMS",
    CCSA: "JOBLESS_CLAIMS",
    NET_LIQUIDITY: "LIQUIDITY",
    "FRED:WALCL": "LIQUIDITY",
    G3_CB_LIQUIDITY: "LIQUIDITY",
    G3_CB: "LIQUIDITY",
    "FRED:WRESBAL": "LIQUIDITY",
    SOFR_IORB: "SOFR_IORB",
    "NYFED:SOFR_IORB": "SOFR_IORB",
    "NYFED:SRF_TOTAL": "REPO_PLUMBING",
    SRF_TOTAL: "REPO_PLUMBING",
    SRF: "REPO_PLUMBING",
    "OFR:REPO_DVP_RATE": "REPO_PLUMBING",
    OFR_DVP: "REPO_PLUMBING",
    "FRED:BAMLH0A0HYM2": "HY_OAS",
    BAMLH0A0HYM2: "HY_OAS",
    HY_OAS: "HY_OAS",
    "FEDBOARD:EBP": "EBP",
    EBP: "EBP",
    "FEDBOARD:FCIG_3YR": "FCIG",
    "FEDBOARD:FCIG_1YR": "FCIG",
    FCIG: "FCIG",
    "FRED:ANFCI": "FINANCIAL_CONDITIONS",
    "EODHD:CMDI": "FINANCIAL_CONDITIONS",
    ANFCI: "FINANCIAL_CONDITIONS",
    CMDI: "FINANCIAL_CONDITIONS",
    VIX_TERM: "VIX_TERM",
    VIX9D_VIX: "VIX_TERM",
    "CBOE:VIX9D": "VIX_TERM",
    "YAHOO:MOVE": "MOVE",
    MOVE: "MOVE",
    "CBOE:SKEW": "SKEW",
    SKEW: "SKEW",
    CVOL_SKEW: "CVOL_SKEW",
    CVOL: "CVOL_SKEW",
    YIELD_DIFF_2Y: "YIELD_DIFF_2Y",
    "2Y_SPREADS": "YIELD_DIFF_2Y",
    COPPER_GOLD: "COPPER_GOLD",
    "HG1/XAUUSD": "COPPER_GOLD",
    COT_Z: "COT_Z",
    ETF_FLOW: "ETF_FLOW",
    CME_VOI: "CME_VOI",
    OPTIONS_PCR: "OPTIONS_PCR",
    CRYPTO_FUNDING: "CRYPTO_FUNDING",
    FINRA_SHORT: "FINRA_SHORT",
    TREASURY_AUCTION: "TREASURY_AUCTION"
  }
  return aliases[raw] ?? raw
}

const TIER_A_RULES: Readonly<Record<string, TierARule>> = {
  MACRO_REGIME: (inp) => {
    const score = inp.value ?? 0
    const quad = strExtra(inp.extra, "quadrant") ?? inp.state ?? "Mixed"
    const strongest = strExtra(inp.extra, "strongestPillar")
    const weakest = strExtra(inp.extra, "weakestPillar")
    const gateNote = strExtra(inp.extra, "riskGateStatus")
    const isId = inp.lang === "id"
    const scoreTxt = fmtSigned(score, 2, inp.lang)
    const regimeTag =
      score >= 0.3
        ? isId
          ? "Risk-On"
          : "Risk-On"
        : score <= -0.3
          ? isId
            ? "Risk-Off"
            : "Risk-Off"
          : isId
            ? "Transisi"
            : "Transition"
    const severity: VerdictSeverity =
      score <= -0.5 ? "stress" : score < 0.3 ? "watch" : score >= 0.5 ? "opportunity" : "calm"

    const pillarClause =
      strongest && weakest
        ? isId
          ? ` Penopang terkuat berasal dari ${strongest}, sedangkan tekanan utama datang dari ${weakest}.`
          : ` Strongest support comes from ${strongest}, while primary drag comes from ${weakest}.`
        : ""
    const gateClause = gateNote ? ` ${gateNote}` : ""
    const implication =
      score >= 0.3
        ? isId
          ? "Kondisi makro mendukung eksposur selektif pada aset siklikal, indeks saham, dan kripto dengan manajemen volatilitas disiplin."
          : "Macro conditions support selective exposure to cyclical assets, equities, and crypto with disciplined volatility sizing."
        : score <= -0.3
          ? isId
            ? "Kondisi makro menuntut pengurangan ukuran posisi aset berisiko dan prioritas pada aset defensif serta kas USD."
            : "Macro conditions warrant reduced risk-asset sizing and defensive tilt toward cash USD and hedges."
          : isId
            ? "Sinyal lintas pilar masih terpecah sehingga pergerakan aset lebih sensitif pada katalis spesifik instrumen."
            : "Cross-pillar signals remain split, leaving price action sensitive to asset-specific catalysts."

    const headline = isId
      ? `Skor Rezim Makro berada di ${scoreTxt} (${regimeTag} · ${quad}).${pillarClause} ${implication}${gateClause}`
      : `Macro Regime Score stands at ${scoreTxt} (${regimeTag} · ${quad}).${pillarClause} ${implication}${gateClause}`
    const watchNextId =
      score >= 0.3
        ? "Pantau penurunan skor komposit di bawah +0,30 atau pelebaran HY OAS ≥ 4,50% sebagai sinyal transisi defensif."
        : score <= -0.3
          ? "Pantau pemulihan skor komposit di atas −0,30 disertai penyempitan HY OAS < 4,00% dan EBP < +0,50 pp."
          : "Pantau penembusan skor komposit ≥ +0,30 (Risk-On) atau ≤ −0,30 (Risk-Off) untuk konfirmasi arah rezim."
    const watchNextEn =
      score >= 0.3
        ? "Watch for composite score dropping below +0.30 or HY OAS widening ≥ 4.50% as a defensive transition signal."
        : score <= -0.3
          ? "Watch for composite score reclaiming above −0.30 alongside HY OAS < 4.00% and EBP < +0.50 pp."
          : "Watch for composite score breaking ≥ +0.30 (Risk-On) or ≤ −0.30 (Risk-Off) for directional regime confirmation."
    return { headline, severity, watchNextId, watchNextEn }
  },

  ASSET_IMPACT: (inp) => {
    const isId = inp.lang === "id"
    const symbol = strExtra(inp.extra, "symbol") ?? inp.label ?? inp.metricId
    const score = inp.value ?? 0
    const verdict = (inp.state ?? (score >= 20 ? "TAILWIND" : score <= -20 ? "HEADWIND" : "MIXED")).toUpperCase()
    const price = numExtra(inp.extra, "price")
    const fastScore = numExtra(inp.extra, "fastScore")
    const topDriver = strExtra(inp.extra, "topDriverLabel")
    const topShare = numExtra(inp.extra, "topDriverSharePct")
    const vetoActive = boolExtra(inp.extra, "vetoActive")
    const defensiveOverlay = boolExtra(inp.extra, "defensiveOverlayActive")

    const pricePart =
      price !== null
        ? `${fmtUnitValue(price, "price", inp.lang)}${inp.delta !== null ? `, ${fmtDeltaClause(inp.delta, "%", inp.deltaWindowLabel, inp.lang)}` : ""}`
        : inp.delta !== null
          ? fmtDeltaClause(inp.delta, "%", inp.deltaWindowLabel, inp.lang)
          : ""
    const alignPart =
      fastScore !== null
        ? (score >= 20 && fastScore >= 20) || (score <= -20 && fastScore <= -20)
          ? isId
            ? ` searah bias cepat 1–5h (${fmtSigned(fastScore, 0, inp.lang)})`
            : ` aligned with 1–5D fast bias (${fmtSigned(fastScore, 0, inp.lang)})`
          : isId
            ? ` berbeda arah dari bias cepat 1–5h (${fmtSigned(fastScore, 0, inp.lang)})`
            : ` diverging from 1–5D fast bias (${fmtSigned(fastScore, 0, inp.lang)})`
        : ""
    const shapleyPart =
      topDriver && topShare !== null
        ? isId
          ? `, dengan penggerak dominan ${topDriver} (${fmtNum(topShare, 0, inp.lang)}% R²)`
          : `, led by ${topDriver} (${fmtNum(topShare, 0, inp.lang)}% R²)`
        : ""

    let implication: string
    let severity: VerdictSeverity
    let watchNextId: string
    let watchNextEn: string
    if (vetoActive) {
      severity = "stress"
      implication = isId
        ? "Gerbang veto risiko aktif sehingga eksposur long agresif ditahan (0×) sampai tekanan stres mereda."
        : "Active risk veto suspends aggressive long exposure (0×) until stress conditions normalize."
      watchNextId =
        "Pantau penonaktifan gerbang veto risiko (EBP < +0,50 pp atau pemulihan drawdown 60H) sebelum menambah eksposur long."
      watchNextEn =
        "Watch for the risk veto gate clearing (EBP < +0.50 pp or 60D drawdown recovery) before restoring long exposure."
    } else if (defensiveOverlay) {
      severity = "opportunity"
      implication = isId
        ? "Overlay defensif logam aktif; secara historis kondisi ini mendukung bias long defensif dibandingkan posisi short simetris."
        : "Defensive metals overlay is active, historically favoring defensive long positioning over symmetric shorting."
      watchNextId =
        "Pantau berakhirnya rezim overlay defensif atau penurunan skor di bawah −20 sebelum melepas bias long defensif."
      watchNextEn =
        "Watch for defensive overlay deactivation or score dropping below −20 before unwinding defensive long bias."
    } else if (verdict === "TAILWIND") {
      severity = "opportunity"
      implication = isId
        ? "Kombinasi faktor fundamental dan aliran dana mendukung bias beli selama katalis utama tidak berbalik."
        : "Fundamental and flow drivers support upside positioning while primary catalysts hold."
      watchNextId =
        "Pantau jika skor komposit turun di bawah +20 atau bias cepat 1–5H berbalik negatif sebagai sinyal pengurangan posisi."
      watchNextEn =
        "Watch for composite score falling below +20 or 1–5D fast bias flipping negative as a position-trimming trigger."
    } else if (verdict === "HEADWIND") {
      severity = "stress"
      implication = isId
        ? "Tekanan makro dan arus dana membebani prospek kenaikan sehingga menuntut sikap defensif atau ukuran posisi lebih kecil."
        : "Macro and flow pressures weigh on upside prospects, warranting defensive positioning or reduced sizing."
      watchNextId =
        "Pantau pemulihan skor di atas −20 serta keselarasan positif bias cepat 1–5H sebelum masuk posisi long."
      watchNextEn =
        "Watch for score recovering above −20 alongside positive 1–5D fast-bias alignment before initiating long exposure."
    } else {
      severity = "watch"
      implication = isId
        ? "Faktor penopang dan penghambat saling mengimbangi sehingga keputusan arah membutuhkan konfirmasi lanjutan."
        : "Supportive and adverse factors offset each other, requiring further confirmation before directional sizing."
      watchNextId =
        "Pantau penembusan skor ≥ +20 (TAILWIND) atau ≤ −20 (HEADWIND) dengan keselarasan bias cepat 1–5H."
      watchNextEn =
        "Watch for score breaking ≥ +20 (TAILWIND) or ≤ −20 (HEADWIND) with 1–5D fast-bias confirmation."
    }

    const headline = isId
      ? `${symbol}${pricePart ? ` (${pricePart})` : ""} berada di zona ${verdict} (${fmtSigned(score, 0, inp.lang)})${alignPart}${shapleyPart}. ${implication}`
      : `${symbol}${pricePart ? ` (${pricePart})` : ""} sits in ${verdict} territory (${fmtSigned(score, 0, inp.lang)})${alignPart}${shapleyPart}. ${implication}`
    return { headline, severity, watchNextId, watchNextEn }
  },

  DFII10: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data US 10Y Real Yield belum tersedia." : "US 10Y real yield data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau rilis harian FRED DFII10 terhadap ambang 2,00%–2,25% dan pergerakan 20H ±8 bp.",
        watchNextEn: "Watch daily FRED DFII10 updates against the 2.00%–2.25% zone and ±8 bp 20D swings."
      }
    }
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, "bp", inp.deltaWindowLabel, inp.lang, true)
    const bp = inp.delta !== null ? Math.round(inp.delta * 100) : 0
    const rising = bp >= 8
    const falling = bp <= -8
    const severity: VerdictSeverity =
      rising || v >= 2.25 ? "stress" : falling ? "opportunity" : "calm"
    const condImpl = rising
      ? isId
        ? "Biaya peluang memegang aset tanpa bunga meningkat, sehingga menekan emas, perak, dan saham pertumbuhan serta menopang USD."
        : "Higher real funding costs raise opportunity cost for non-yielding assets, pressuring gold, silver, and growth equities while supporting USD."
      : falling
        ? isId
          ? "Penurunan biaya modal riil melonggarkan valuasi saham pertumbuhan dan menjadi penopang utama bagi emas serta perak."
          : "Declining real discount rates ease valuation pressure on growth equities and support gold and silver."
        : isId
          ? "Biaya modal riil bergerak stabil sehingga arah logam mulia dan indeks saham lebih ditentukan oleh faktor USD dan arus dana."
          : "Real discount rates are stable, leaving metals and equities driven primarily by USD trends and institutional flows."

    const headline = isId
      ? `Imbal hasil riil AS 10Y berada di ${fmtNum(v, 2, inp.lang)}%${joinParens([band, dir])}. ${condImpl}`
      : `US 10Y real yield sits at ${fmtNum(v, 2, inp.lang)}%${joinParens([band, dir])}. ${condImpl}`
    const watchNextId =
      rising || v >= 2.25
        ? "Pantau penurunan DFII10 di bawah 2,00% atau pembalikan Δ20H ≤ −8 bp untuk meredakan tekanan pada emas dan saham pertumbuhan."
        : falling
          ? "Pantau apakah DFII10 bertahan di bawah 1,80% atau memantul ≥ +8 bp dalam 20H yang dapat memicu rotasi ke USD."
          : "Pantau penembusan DFII10 ≥ 2,25% (stres) atau pergerakan Δ20H melampaui ±8 bp sebagai pemicu arah baru."
    const watchNextEn =
      rising || v >= 2.25
        ? "Watch for DFII10 breaking below 2.00% or a ≤ −8 bp 20D reversal to relieve pressure on gold and growth equities."
        : falling
          ? "Watch whether DFII10 holds below 1.80% or rebounds ≥ +8 bp over 20D, which could trigger a USD rotation."
          : "Watch for DFII10 breaking ≥ 2.25% (stress) or a 20D move beyond ±8 bp as the next directional trigger."
    return { headline, severity, watchNextId, watchNextEn }
  },

  DGS2: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data yield US 2Y belum tersedia." : "US 2Y yield data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau rilis harian yield US 2Y (DGS2) terhadap pergeseran ±10 bp dalam 20H.",
        watchNextEn: "Watch daily US 2Y yield (DGS2) prints for ±10 bp shifts over 20D."
      }
    }
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, "bp", inp.deltaWindowLabel, inp.lang, true)
    const bp = inp.delta !== null ? Math.round(inp.delta * 100) : 0
    const hawkish = bp >= 10
    const dovish = bp <= -10
    const severity: VerdictSeverity = hawkish ? "watch" : dovish ? "opportunity" : "calm"
    const condImpl = hawkish
      ? isId
        ? "Pasar mengantisipasi suku bunga The Fed bertahan lebih ketat, memperkuat DXY dan USDJPY serta menekan EURUSD dan saham durasi panjang."
        : "Markets are repricing tighter Fed policy, supporting DXY and USDJPY while weighing on EURUSD and long-duration equities."
      : dovish
        ? isId
          ? "Ekspektasi pelonggaran suku bunga jangka pendek meningkat, melemahkan keunggulan carry USD dan menopang indeks saham serta emas."
          : "Front-end easing expectations are building, eroding USD carry support while lifting equities and gold."
        : isId
          ? "Ekspektasi jalur suku bunga The Fed 2 tahun relatif stabil tanpa repricing tajam."
          : "Front-end Fed policy expectations remain anchored without sharp repricing."

    const headline = isId
      ? `Yield Treasury AS 2Y berada di ${fmtNum(v, 2, inp.lang)}%${joinParens([band, dir])}. ${condImpl}`
      : `US 2Y Treasury yield stands at ${fmtNum(v, 2, inp.lang)}%${joinParens([band, dir])}. ${condImpl}`
    const watchNextId = hawkish
      ? "Pantau apakah DGS2 bertahan di atas level saat ini atau berbalik turun ≤ −10 bp setelah rilis CPI/NFP."
      : dovish
        ? "Pantau kelanjutan penurunan DGS2 atau pembalikan ≥ +10 bp jika data inflasi kembali mengejutkan ke atas."
        : "Pantau pergeseran DGS2 melampaui ±10 bp dalam 20H menjelang keputusan FOMC atau rilis tenaga kerja."
    const watchNextEn = hawkish
      ? "Watch whether DGS2 holds current highs or reverses ≤ −10 bp following upcoming CPI/NFP prints."
      : dovish
        ? "Watch for continued DGS2 compression or a ≥ +10 bp snapback if inflation data surprises to the upside."
        : "Watch for DGS2 repricing beyond ±10 bp over 20D ahead of FOMC decisions or labor prints."
    return { headline, severity, watchNextId, watchNextEn }
  },

  YIELD_CURVE: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data kemiringan kurva obligasi belum tersedia." : "Yield curve slope data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau spread kurva obligasi terhadap ambang 0,00% (inversi) dan pergeseran ≥ +15 bp.",
        watchNextEn: "Watch yield curve spreads against the 0.00% inversion line and ≥ +15 bp steepening moves."
      }
    }
    const label = inp.label ?? (inp.metricId.toUpperCase().includes("2S10S") ? "Kurva 2s10s" : "Kurva 10Y−3M")
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, "bp", inp.deltaWindowLabel, inp.lang, true)
    const inverted = v < 0
    const steepening = inp.delta !== null && inp.delta >= 0.15
    const severity: VerdictSeverity = inverted ? "stress" : steepening ? "watch" : "calm"
    const condImpl = inverted
      ? isId
        ? "Kurva terinversi menandakan kebijakan moneter restriktif dan tekanan margin kredit perbankan, meningkatkan kewaspadaan perlambatan siklus."
        : "An inverted curve signals restrictive monetary policy and compressed bank lending margins, elevating late-cycle slowdown risk."
      : steepening
        ? isId
          ? "Penajaman kurva mencerminkan normalisasi suku bunga jangka pendek atau kenaikan premi term, mendukung sektor siklikal dan perbankan."
          : "Curve steepening reflects front-end easing or rising term premium, supporting cyclical and financial equities."
        : isId
          ? "Kurva positif dan stabil menandakan transmisi kredit jangka panjang berjalan normal."
          : "A positive, steady curve indicates normal credit transmission across maturities."

    const headline = isId
      ? `${label} berada di ${fmtSigned(v, 2, inp.lang)}%${joinParens([band, dir])}. ${condImpl}`
      : `${label} stands at ${fmtSigned(v, 2, inp.lang)}%${joinParens([band, dir])}. ${condImpl}`
    const watchNextId = inverted
      ? "Pantau penembusan kurva kembali di atas 0,00% (disinversi) atau bull-steepening ≥ +15 bp sebagai sinyal transisi siklus."
      : steepening
        ? "Pantau apakah penajaman ≥ +15 bp didorong turunnya yield 2Y (pelonggaran) atau lonjakan yield 10Y (premi term)."
        : "Pantau jika spread kembali turun di bawah 0,00% atau menajam ≥ +15 bp dalam 20H."
    const watchNextEn = inverted
      ? "Watch for curve disinversion above 0.00% or ≥ +15 bp bull-steepening as a late-cycle transition signal."
      : steepening
        ? "Watch whether the ≥ +15 bp steepening is led by falling 2Y yields (easing) or rising 10Y yields (term premium)."
        : "Watch for the spread slipping back below 0.00% or steepening ≥ +15 bp over 20D."
    return { headline, severity, watchNextId, watchNextEn }
  },

  INFLATION_CORE: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data inflasi inti belum tersedia." : "Core inflation data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau rilis bulanan inflasi inti terhadap ambang target 2,00%–2,30% dan batas panas ≥ 3,00%.",
        watchNextEn: "Watch monthly core inflation releases against the 2.00%–2.30% target band and ≥ 3.00% hot threshold."
      }
    }
    const name = inp.label ?? inp.metricId
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, "%", inp.deltaWindowLabel, inp.lang)
    const hot = v >= 3.0
    const aboveTarget = v > 2.3
    const cooling = v <= 2.3
    const severity: VerdictSeverity = hot ? "stress" : aboveTarget ? "watch" : "calm"
    const condImpl = hot
      ? isId
        ? "Tekanan harga jauh di atas target 2% The Fed, membatasi ruang pemangkasan suku bunga dan menjaga tekanan yield naik pada obligasi serta saham."
        : "Price pressures remain well above the 2% Fed target, constraining rate-cut room and keeping upward yield pressure on bonds and equities."
      : cooling
        ? isId
          ? "Inflasi mendekati target 2% The Fed, membuka ruang kebijakan lebih akomodatif bagi obligasi durasi panjang dan aset risiko."
          : "Inflation is converging toward the 2% Fed target, giving policymakers room to stay accommodative for duration and risk assets."
        : isId
          ? "Inflasi masih bertahan sedikit di atas target 2%, membuat The Fed cenderung berhati-hati dan menjaga volatilitas data makro."
          : "Inflation remains moderately above the 2% target, keeping the Fed cautious and markets sensitive to upcoming inflation prints."

    const headline = isId
      ? `${name} berada di ${fmtNum(v, 2, inp.lang)}%${joinParens([band, dir])}. ${condImpl}`
      : `${name} stands at ${fmtNum(v, 2, inp.lang)}%${joinParens([band, dir])}. ${condImpl}`
    const watchNextId = hot
      ? "Pantau penurunan beruntun di bawah 3,00% menuju 2,30% sebelum pasar obligasi dapat menghargai pelonggaran Fed."
      : cooling
        ? "Pantau kestabilan inflasi di ≤ 2,30% dan waspadai pantulan kembali di atas 2,50%."
        : "Pantau penembusan di bawah 2,30% (konvergensi target) atau kenaikan ≥ 3,00% (re-akselerasi harga)."
    const watchNextEn = hot
      ? "Watch for consecutive prints below 3.00% toward 2.30% before bond markets price sustained Fed easing."
      : cooling
        ? "Watch for inflation holding at ≤ 2.30% and guard against any rebound back above 2.50%."
        : "Watch for a break below 2.30% (target convergence) or a move ≥ 3.00% (price re-acceleration)."
    return { headline, severity, watchNextId, watchNextEn }
  },

  CFNAI: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data CFNAI-MA3 belum tersedia." : "CFNAI-MA3 data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau rilis bulanan CFNAI-MA3 terhadap garis tren 0,00 dan ambang kontraksi −0,70.",
        watchNextEn: "Watch monthly CFNAI-MA3 releases against the 0.00 trendline and −0.70 contraction threshold."
      }
    }
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, "index", inp.deltaWindowLabel, inp.lang)
    const recession = v <= -0.7
    const belowTrend = v < 0
    const severity: VerdictSeverity = recession ? "stress" : belowTrend ? "watch" : "calm"
    const condImpl = recession
      ? isId
        ? "Aktivitas ekonomi melampaui ambang kontraksi historis (−0,70), menuntut postur defensif pada ekuitas siklikal dan energi serta preferensi pada Treasury dan emas."
        : "Economic activity has breached the historical contraction threshold (−0.70), warranting defensive equity positioning and preference for Treasuries and gold."
      : belowTrend
        ? isId
          ? "Pertumbuhan ekonomi AS berjalan di bawah tren jangka panjang namun belum kontraksi, sehingga aset siklikal dan tembaga lebih rentan terhadap perlambatan laba."
          : "US economic activity is running below historical trend without formal contraction, leaving cyclicals and copper sensitive to earnings revisions."
        : isId
          ? "Pertumbuhan ekonomi berada di atas tren historis, mendukung kinerja indeks saham siklikal, energi, dan logam industri."
          : "Economic growth is tracking above historical trend, supporting cyclical equities, energy, and industrial metals."

    const headline = isId
      ? `Indeks Aktivitas Chicago Fed (CFNAI-MA3) berada di ${fmtSigned(v, 2, inp.lang)}${joinParens([band, dir])}. ${condImpl}`
      : `Chicago Fed Activity Index (CFNAI-MA3) stands at ${fmtSigned(v, 2, inp.lang)}${joinParens([band, dir])}. ${condImpl}`
    const watchNextId = recession
      ? "Pantau pemulihan CFNAI-MA3 di atas −0,70 untuk keluar dari zona kontraksi historis."
      : belowTrend
        ? "Pantau apakah indeks menembus ke bawah −0,70 (kontraksi) atau pulih di atas 0,00 (ekspansi tren)."
        : "Pantau apakah CFNAI-MA3 bertahan di atas 0,00 atau melemah di bawah −0,30."
    const watchNextEn = recession
      ? "Watch for CFNAI-MA3 recovering above −0.70 to exit the historical contraction zone."
      : belowTrend
        ? "Watch whether the index breaks below −0.70 (contraction) or reclaims 0.00 (above-trend expansion)."
        : "Watch whether CFNAI-MA3 holds above 0.00 or slips below −0.30."
    return { headline, severity, watchNextId, watchNextEn }
  },

  SAHM: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data Sahm Rule belum tersedia." : "Sahm Rule data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau rilis bulanan Sahm Rule terhadap zona waspada +0,35 pp dan pemicu resesi +0,50 pp.",
        watchNextEn: "Watch monthly Sahm Rule readings against the +0.35 pp warning zone and +0.50 pp recession trigger."
      }
    }
    const dir = fmtDeltaClause(inp.delta, "pp", inp.deltaWindowLabel, inp.lang)
    const triggered = v >= 0.5
    const warning = v >= 0.35
    const severity: VerdictSeverity = triggered ? "stress" : warning ? "watch" : "calm"
    const condImpl = triggered
      ? isId
        ? "Ambang resesi Sahm Rule (≥ +0,50 pp) telah terpicu, menandakan pelemahan pasar tenaga kerja yang cepat dan risiko koreksi ekuitas serta kredit."
        : "The Sahm Rule recession threshold (≥ +0.50 pp) is triggered, signaling rapid labor-market deterioration and heightened equity/credit drawdown risk."
      : warning
        ? isId
          ? "Indikator mendekati ambang peringatan (+0,50 pp); kenaikan pengangguran lanjutan berisiko menggeser rezim ke kontraksi."
          : "The indicator is approaching the +0.50 pp trigger; further unemployment rises risk shifting the macro regime into contraction."
        : isId
          ? "Pasar tenaga kerja berada jauh di bawah ambang resesi Sahm (+0,50 pp), menjaga lantai permintaan domestik."
          : "Labor-market conditions sit well below the +0.50 pp recession trigger, preserving domestic demand support."

    const headline = isId
      ? `Indikator Sahm Rule berada di ${fmtSigned(v, 2, inp.lang)} pp${joinParens([dir])}. ${condImpl}`
      : `Sahm Rule indicator sits at ${fmtSigned(v, 2, inp.lang)} pp${joinParens([dir])}. ${condImpl}`
    const watchNextId = triggered
      ? "Pantau penurunan klaim pengangguran (ICSA < 240K) dan pemulihan Sahm Rule di bawah +0,50 pp."
      : warning
        ? "Pantau penembusan ambang resmi ≥ +0,50 pp pada rilis tingkat pengangguran AS berikutnya."
        : "Pantau kenaikan indikator menuju zona waspada +0,35 pp atau pemicu +0,50 pp."
    const watchNextEn = triggered
      ? "Watch for jobless claims cooling (ICSA < 240K) and the Sahm Rule receding below +0.50 pp."
      : warning
        ? "Watch for a breach of the +0.50 pp official trigger on the next US unemployment release."
        : "Watch for the indicator rising toward the +0.35 pp warning level or +0.50 pp trigger."
    return { headline, severity, watchNextId, watchNextEn }
  },

  JOBLESS_CLAIMS: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data klaim pengangguran belum tersedia." : "Jobless claims data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau rilis mingguan klaim pengangguran terhadap ambang stres (ICSA ≥ 260K / CCSA ≥ 2.000K).",
        watchNextEn: "Watch weekly jobless claims against stress thresholds (ICSA ≥ 260K / CCSA ≥ 2,000K)."
      }
    }
    const isCont = inp.metricId.toUpperCase().includes("CCSA")
    const valK = v > 5000 ? v / 1000 : v
    const deltaK = inp.delta !== null ? (Math.abs(inp.delta) > 500 ? inp.delta / 1000 : inp.delta) : null
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(deltaK, "k", inp.deltaWindowLabel, inp.lang)
    const stress = isCont ? valK >= 2000 : valK >= 260
    const rising = deltaK !== null && deltaK >= (isCont ? 40 : 15)
    const severity: VerdictSeverity = stress ? "stress" : rising ? "watch" : "calm"
    const name = isCont
      ? isId
        ? "Klaim Pengangguran Lanjutan (CCSA)"
        : "Continuing Jobless Claims (CCSA)"
      : isId
        ? "Klaim Pengangguran Mingguan (ICSA)"
        : "Initial Jobless Claims (ICSA)"
    const condImpl = stress
      ? isId
        ? "Kenaikan PHK mempercepat pelonggaran pasar tenaga kerja, menekan aset siklikal namun mendukung obligasi pemerintah dan ekspektasi pemangkasan suku bunga."
        : "Rising layoffs signal accelerating labor slack, weighing on cyclicals while supporting Treasuries and rate-cut pricing."
      : rising
        ? isId
          ? "Tren klaim mulai menanjak sehingga perlu dipantau terhadap konfirmasi pelemahan tenaga kerja."
          : "Claims are edging higher and warrant monitoring for broader labor softening."
        : isId
          ? "Klaim pengangguran bertahan rendah, mengonfirmasi ketahanan pasar tenaga kerja AS."
          : "Jobless claims remain contained, confirming resilient US labor-market conditions."

    const headline = isId
      ? `${name} berada di ${fmtNum(valK, 0, inp.lang)}K${joinParens([band, dir])}. ${condImpl}`
      : `${name} stands at ${fmtNum(valK, 0, inp.lang)}K${joinParens([band, dir])}. ${condImpl}`
    const limitId = isCont ? "2.000K" : "260K"
    const limitEn = isCont ? "2,000K" : "260K"
    const stepK = isCont ? "40K" : "15K"
    const watchNextId = stress
      ? `Pantau penurunan klaim kembali di bawah ${limitId} untuk meredakan kekhawatiran pelemahan tenaga kerja.`
      : rising
        ? `Pantau apakah tren kenaikan berlanjut menembus ambang stres ${limitId}.`
        : `Pantau lonjakan mingguan ≥ +${stepK} atau penembusan level ${limitId}.`
    const watchNextEn = stress
      ? `Watch for claims dropping back below ${limitEn} to ease labor-slack concerns.`
      : rising
        ? `Watch whether the upward drift extends through the ${limitEn} stress threshold.`
        : `Watch for weekly spikes ≥ +${stepK} or a break above ${limitEn}.`
    return { headline, severity, watchNextId, watchNextEn }
  },

  LIQUIDITY: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data likuiditas bank sentral belum tersedia." : "Central bank liquidity data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau perubahan likuiditas bersih terhadap ambang ekspansi (> +$15B) dan kontraksi (< −$25B).",
        watchNextEn: "Watch net liquidity changes against the expansion (> +$15B) and drain (< −$25B) thresholds."
      }
    }
    const name = inp.label ?? (inp.metricId.toUpperCase().includes("G3") ? "Likuiditas Bank Sentral G3" : "Likuiditas Bersih The Fed")
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, inp.unit === "usd_t" ? "usd_b" : inp.unit, inp.deltaWindowLabel, inp.lang)
    const d = inp.delta ?? 0
    const expanding = d > 15
    const contracting = d < -25
    const severity: VerdictSeverity = contracting ? "stress" : expanding ? "opportunity" : "calm"
    const condImpl = expanding
      ? isId
        ? "Ekspansi likuiditas sistem perbankan menambah kapasitas penyerapan pasar dan menopang kripto, indeks saham, serta emas."
        : "Expanding system liquidity increases market absorption capacity and supports crypto, equities, and gold."
      : contracting
        ? isId
          ? "Penyerapan likuiditas mengurangi cadangan berlebih dan memperketat kondisi aset berisiko terutama kripto serta saham pertumbuhan."
          : "Liquidity contraction drains excess reserves and tightens conditions for risk assets, especially crypto and growth equities."
        : isId
          ? "Aliran likuiditas bank sentral bergerak mendatar tanpa dorongan ekspansi atau kontraksi baru."
          : "Central bank liquidity flows remain flat without fresh expansion or drain impulses."

    const headline = isId
      ? `${name} berada di ${fmtUnitValue(v, inp.unit, inp.lang)}${joinParens([band, dir])}. ${condImpl}`
      : `${name} sits at ${fmtUnitValue(v, inp.unit, inp.lang)}${joinParens([band, dir])}. ${condImpl}`
    const watchNextId = expanding
      ? "Pantau kelanjutan ekspansi (> +$15B) atau pembalikan penyerapan akibat kenaikan saldo TGA/RRP."
      : contracting
        ? "Pantau perlambatan kontraksi di atas −$25B atau kembalinya arus injeksi likuiditas bersih > +$15B."
        : "Pantau penembusan perubahan likuiditas melampaui +$15B (ekspansi) atau di bawah −$25B (kontraksi)."
    const watchNextEn = expanding
      ? "Watch for sustained expansion (> +$15B) or a liquidity drain driven by rising TGA/RRP balances."
      : contracting
        ? "Watch for the drain moderating above −$25B or a return to net liquidity injections > +$15B."
        : "Watch for liquidity flows breaking above +$15B (expansion) or below −$25B (contraction)."
    return { headline, severity, watchNextId, watchNextEn }
  },

  SOFR_IORB: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data spread SOFR−IORB belum tersedia." : "SOFR−IORB spread data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau spread SOFR−IORB harian terhadap ambang pengetatan +8 bp dan stres akut +15 bp.",
        watchNextEn: "Watch daily SOFR−IORB spreads against the +8 bp tightening and +15 bp acute stress thresholds."
      }
    }
    const dir = fmtDeltaClause(inp.delta, "bp", inp.deltaWindowLabel, inp.lang)
    const acute = v >= 15
    const tight = v >= 8
    const severity: VerdictSeverity = acute ? "stress" : tight ? "watch" : "calm"
    const condImpl = tight
      ? isId
        ? "Spread melampaui ambang pengetatan (+8 bp), menandakan kelangkaan likuiditas pasar repo jangka pendek yang mendukung kas USD dan meningkatkan risiko tekanan jangka pendek pada kripto serta indeks saham."
        : "The spread exceeds the +8 bp tightening threshold, signaling tight short-term repo funding that bids USD cash and raises near-term pullback risk for crypto and equities."
      : isId
        ? "Pendanaan pasar uang repo berjalan longgar tanpa tanda kelangkaan cadangan bank, menjaga stabilitas kolateral lintas aset."
        : "Money-market repo funding remains ample without bank reserve scarcity, keeping cross-asset collateral stable."

    const headline = isId
      ? `Spread pendanaan SOFR−IORB berada di ${fmtSigned(v, 1, inp.lang)} bp${joinParens([dir])}. ${condImpl}`
      : `SOFR−IORB funding spread stands at ${fmtSigned(v, 1, inp.lang)} bp${joinParens([dir])}. ${condImpl}`
    const watchNextId = acute
      ? "Pantau penyempitan spread kembali di bawah +8 bp dan lonjakan penggunaan SRF sebagai katup pengaman repo."
      : tight
        ? "Pantau apakah spread meluas melewati +15 bp (stres akut) atau kembali normal di bawah +5 bp."
        : "Pantau pelebaran spread SOFR−IORB ≥ +8 bp saat tanggal penyelesaian Treasury atau akhir kuartal."
    const watchNextEn = acute
      ? "Watch for the spread compressing back below +8 bp alongside SRF usage as a repo pressure valve."
      : tight
        ? "Watch whether the spread widens past +15 bp (acute stress) or normalizes back below +5 bp."
        : "Watch for SOFR−IORB widening ≥ +8 bp around Treasury settlement dates or quarter-ends."
    return { headline, severity, watchNextId, watchNextEn }
  },

  REPO_PLUMBING: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data pasar repo (SRF/OFR DVP) belum tersedia." : "Repo plumbing (SRF/OFR DVP) data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau aktivitas pasar repo terhadap ambang stres (SRF ≥ $10B atau z-score OFR DVP ≥ +1,20σ).",
        watchNextEn: "Watch repo plumbing activity against stress thresholds (SRF ≥ $10B or OFR DVP z-score ≥ +1.20σ)."
      }
    }
    const isSrf = inp.metricId.toUpperCase().includes("SRF")
    const dir = fmtDeltaClause(inp.delta, inp.unit, inp.deltaWindowLabel, inp.lang)
    const elevated = isSrf ? v >= 10 : (inp.zScore ?? 0) >= 1.2
    const severity: VerdictSeverity = elevated ? "stress" : "calm"
    const name = isSrf
      ? isId
        ? "Penggunaan Standing Repo Facility (SRF)"
        : "Standing Repo Facility (SRF) Usage"
      : isId
        ? "Suku Bunga Repo OFR DVP"
        : "OFR DVP Repo Rate"
    const condImpl = elevated
      ? isId
        ? "Peningkatan permintaan pendanaan repo menandakan tekanan kolateral dealer sehingga berpotensi memicu penghindaran risiko jangka pendek."
        : "Elevated repo funding demand indicates dealer collateral tightness and raises short-term risk-aversion pressure."
      : isId
        ? "Aktivitas pasar repo berada di kisaran normal tanpa gangguan likuiditas pendanaan harian."
        : "Repo market activity remains within normal bounds without daily funding stress."

    const headline = isId
      ? `${name} berada di ${fmtUnitValue(v, inp.unit, inp.lang)}${joinParens([dir])}. ${condImpl}`
      : `${name} stands at ${fmtUnitValue(v, inp.unit, inp.lang)}${joinParens([dir])}. ${condImpl}`
    const watchNextId = elevated
      ? `Pantau meredanya permintaan repo (${isSrf ? "SRF < $10B" : "z < +1,20σ"}) untuk mengonfirmasi normalisasi kolateral dealer.`
      : `Pantau lonjakan mendadak melewati ${isSrf ? "$10B pada SRF" : "+1,20σ pada OFR DVP"} sebagai sinyal awal kelangkaan likuiditas.`
    const watchNextEn = elevated
      ? `Watch for repo demand cooling (${isSrf ? "SRF < $10B" : "z < +1.20σ"}) to confirm dealer collateral normalization.`
      : `Watch for sudden spikes above ${isSrf ? "$10B in SRF usage" : "+1.20σ on OFR DVP"} as an early funding-stress alert.`
    return { headline, severity, watchNextId, watchNextEn }
  },

  HY_OAS: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data HY Credit OAS belum tersedia." : "HY Credit OAS data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau spread HY OAS terhadap ambang stres 4,50% dan pelebaran 20H ≥ +25 bp.",
        watchNextEn: "Watch HY OAS spreads against the 4.50% stress level and ≥ +25 bp 20D widening."
      }
    }
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, "bp", inp.deltaWindowLabel, inp.lang, true)
    const bp = inp.delta !== null ? Math.round(inp.delta * 100) : 0
    const stress = v >= 4.5 || bp >= 25
    const tightening = bp <= -15
    const severity: VerdictSeverity = stress ? "stress" : tightening ? "opportunity" : "calm"
    const condImpl = stress
      ? isId
        ? "Pelebaran premi risiko kredit korporasi menandakan penghindaran risiko institusi, menekan indeks saham dan kripto serta menguatkan permintaan aset defensif."
        : "Widening corporate credit spreads signal institutional risk aversion, pressuring equities and crypto while lifting defensive demand."
      : tightening
        ? isId
          ? "Penyempitan spread kredit mengonfirmasi selera risiko institusi yang sehat untuk indeks saham dan aset siklikal."
          : "Tightening credit spreads confirm healthy institutional risk appetite for equities and cyclicals."
        : isId
          ? "Spread kredit korporasi tetap tenang tanpa indikasi stres pembiayaan."
          : "Corporate credit spreads remain calm with no financing stress signals."

    const headline = isId
      ? `Spread kredit High Yield (HY OAS) berada di ${fmtNum(v, 2, inp.lang)}%${joinParens([band, dir])}. ${condImpl}`
      : `US High Yield Credit OAS stands at ${fmtNum(v, 2, inp.lang)}%${joinParens([band, dir])}. ${condImpl}`
    const watchNextId = stress
      ? "Pantau penyempitan HY OAS kembali di bawah 4,50% dan pembalikan Δ20H ≤ −15 bp."
      : tightening
        ? "Pantau apakah HY OAS bertahan ketat atau berbalik melebar ≥ +25 bp dalam 20H."
        : "Pantau penembusan HY OAS ≥ 4,50% atau pelebaran cepat ≥ +25 bp dalam 20H."
    const watchNextEn = stress
      ? "Watch for HY OAS compressing back below 4.50% and a ≤ −15 bp 20D reversal."
      : tightening
        ? "Watch whether HY OAS stays compressed or reverses ≥ +25 bp wider over 20D."
        : "Watch for HY OAS breaking ≥ 4.50% or widening rapidly by ≥ +25 bp over 20D."
    return { headline, severity, watchNextId, watchNextEn }
  },

  EBP: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data Fed Excess Bond Premium (EBP) belum tersedia." : "Fed Excess Bond Premium (EBP) data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau rilis Fed EBP terhadap zona waspada +0,25 pp dan pemicu risiko ekor +0,50 pp.",
        watchNextEn: "Watch Fed EBP prints against the +0.25 pp watch level and +0.50 pp tail-risk trigger."
      }
    }
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, "pp", inp.deltaWindowLabel, inp.lang)
    const triggered = v >= 0.5
    const elevated = v >= 0.25
    const severity: VerdictSeverity = triggered ? "stress" : elevated ? "watch" : "calm"
    const condImpl = triggered
      ? isId
        ? "Gerbang risiko ekor aktif (≥ +0,50 pp): secara historis volatilitas ekuitas meningkat tajam sementara emas mengungguli sebagai lindung nilai stres kredit."
        : "Tail-risk guard is active (≥ +0.50 pp): historically equity volatility surges while gold outperforms as a systemic credit hedge."
      : elevated
        ? isId
          ? "Premi kredit korporasi naik mendekati ambang stres (+0,50 pp), menuntut disiplin ukuran posisi pada ekuitas dan kripto."
          : "Corporate risk premia are approaching the +0.50 pp stress threshold, calling for disciplined sizing in equities and crypto."
        : isId
          ? "Premi risiko kredit berada di bawah ambang stres (+0,50 pp) sehingga filter risiko ekor tidak aktif."
          : "Corporate credit risk premium sits below the +0.50 pp stress threshold, keeping the tail-risk guard inactive."

    const headline = isId
      ? `Fed Excess Bond Premium (EBP) berada di ${fmtSigned(v, 2, inp.lang)} pp${joinParens([band, dir])}. ${condImpl}`
      : `Fed Excess Bond Premium (EBP) sits at ${fmtSigned(v, 2, inp.lang)} pp${joinParens([band, dir])}. ${condImpl}`
    const watchNextId = triggered
      ? "Pantau penurunan EBP di bawah +0,50 pp untuk menonaktifkan gerbang risiko ekor lintas aset."
      : elevated
        ? "Pantau penembusan ambang stres resmi ≥ +0,50 pp atau pembalikan turun di bawah +0,25 pp."
        : "Pantau kenaikan EBP melewati +0,25 pp sebagai peringatan dini pengetatan premi kredit."
    const watchNextEn = triggered
      ? "Watch for EBP dropping below +0.50 pp to deactivate the cross-asset tail-risk guard."
      : elevated
        ? "Watch for a breach of the +0.50 pp stress trigger or a retreat back below +0.25 pp."
        : "Watch for EBP rising past +0.25 pp as an early warning of tightening credit risk premia."
    return { headline, severity, watchNextId, watchNextEn }
  },

  FCIG: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data Fed FCI-G belum tersedia." : "Fed FCI-G data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau indeks FCI-G terhadap ambang pengetatan ≥ +0,30 pp dan pelonggaran ≤ −0,30 pp.",
        watchNextEn: "Watch FCI-G against the ≥ +0.30 pp tightening and ≤ −0.30 pp easing thresholds."
      }
    }
    const dir = fmtDeltaClause(inp.delta, "pp", inp.deltaWindowLabel, inp.lang)
    const tightening = v >= 0.3 || (inp.delta !== null && inp.delta >= 0.2)
    const easing = v <= -0.3 || (inp.delta !== null && inp.delta <= -0.2)
    const severity: VerdictSeverity = tightening ? "watch" : easing ? "opportunity" : "calm"
    const condImpl = tightening
      ? isId
        ? "Impuls kondisi finansial mengetat dan menjadi hambatan bagi pertumbuhan PDB kuartal mendatang serta likuiditas aset risiko."
        : "Financial conditions impulse is tightening, creating a headwind for forward GDP growth and risk-asset liquidity."
      : easing
        ? isId
          ? "Pelunakan impuls kondisi finansial mendukung ekspansi kredit, kripto, dan saham siklikal."
          : "Easing financial conditions impulse supports credit expansion, crypto, and cyclical equities."
        : isId
          ? "Impuls kondisi finansial berada di kisaran netral terhadap pertumbuhan ekonomi."
          : "Financial conditions impulse sits near neutral for forward economic growth."

    const headline = isId
      ? `Indeks Kondisi Finansial The Fed (FCI-G) berada di ${fmtSigned(v, 2, inp.lang)} pp${joinParens([dir])}. ${condImpl}`
      : `Fed Financial Conditions Impulse (FCI-G) stands at ${fmtSigned(v, 2, inp.lang)} pp${joinParens([dir])}. ${condImpl}`
    const watchNextId = tightening
      ? "Pantau apakah pengetatan FCI-G berlanjut di atas +0,30 pp atau mereda di bawah 0,00 pp."
      : easing
        ? "Pantau kestabilan FCI-G di bawah −0,30 pp untuk menjaga dukungan likuiditas pertumbuhan."
        : "Pantau pergeseran FCI-G melampaui ±0,30 pp atau perubahan Δ ≥ ±0,20 pp."
    const watchNextEn = tightening
      ? "Watch whether FCI-G tightening persists above +0.30 pp or moderates back below 0.00 pp."
      : easing
        ? "Watch for FCI-G holding below −0.30 pp to sustain growth-supportive financial conditions."
        : "Watch for FCI-G breaking beyond ±0.30 pp or shifting by ≥ ±0.20 pp."
    return { headline, severity, watchNextId, watchNextEn }
  },

  FINANCIAL_CONDITIONS: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data stres finansial belum tersedia." : "Financial stress data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau indeks kondisi finansial terhadap ambang stres z ≥ +1,00σ (persentil ≥ 80).",
        watchNextEn: "Watch financial conditions indices against the z ≥ +1.00σ (≥ 80th percentile) stress threshold."
      }
    }
    const name = inp.label ?? inp.metricId
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, inp.unit, inp.deltaWindowLabel, inp.lang)
    const z = inp.zScore ?? 0
    const stressed = z >= 1.0 || (inp.percentile !== null && inp.percentile !== undefined && inp.percentile >= 80)
    const loose = z <= -0.5 || (inp.percentile !== null && inp.percentile !== undefined && inp.percentile <= 25)
    const severity: VerdictSeverity = stressed ? "stress" : loose ? "calm" : "watch"
    const condImpl = stressed
      ? isId
        ? "Kondisi pasar kredit dan keuangan lebih ketat dari norma historis, meningkatkan risiko koreksi aset berisiko."
        : "Credit and financial conditions are tighter than historical norms, elevating drawdown risk across risk assets."
      : loose
        ? isId
          ? "Kondisi keuangan lebih longgar dari rata-rata historis, mendukung selera risiko pasar."
          : "Financial conditions are looser than historical averages, supporting market risk appetite."
        : isId
          ? "Kondisi keuangan berada dalam rentang normal tanpa eskalasi tekanan sistemik."
          : "Financial conditions remain within normal historical ranges without systemic stress."

    const headline = isId
      ? `${name} berada di ${fmtNum(v, 2, inp.lang)}${joinParens([band, dir])}. ${condImpl}`
      : `${name} stands at ${fmtNum(v, 2, inp.lang)}${joinParens([band, dir])}. ${condImpl}`
    const watchNextId = stressed
      ? "Pantau penurunan z-score kembali di bawah +1,00σ (persentil < 80) untuk meredakan tekanan sistemik."
      : loose
        ? "Pantau kenaikan z-score di atas −0,50σ sebagai tanda awal normalisasi kondisi kredit."
        : "Pantau penembusan z ≥ +1,00σ (pengetatan) atau z ≤ −0,50σ (pelonggaran)."
    const watchNextEn = stressed
      ? "Watch for the z-score receding below +1.00σ (< 80th percentile) to ease systemic stress."
      : loose
        ? "Watch for the z-score rising above −0.50σ as an early sign of credit normalization."
        : "Watch for a break above z ≥ +1.00σ (tightening) or below z ≤ −0.50σ (easing)."
    return { headline, severity, watchNextId, watchNextEn }
  },

  VIX_TERM: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data struktur VIX9D/VIX belum tersedia." : "VIX9D/VIX term structure data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau rasio VIX9D/VIX terhadap ambang Backwardation 1,00× dan Contango dalam < 0,85×.",
        watchNextEn: "Watch the VIX9D/VIX ratio against the 1.00× Backwardation line and < 0.85× deep Contango."
      }
    }
    const dir = fmtDeltaClause(inp.delta, "ratio", inp.deltaWindowLabel, inp.lang)
    const backwardation = v >= 1.0 || (inp.state ?? "").toUpperCase() === "BACKWARDATION"
    const deepContango = v < 0.85
    const severity: VerdictSeverity = backwardation ? "stress" : deepContango ? "calm" : "watch"
    const condImpl = backwardation
      ? isId
        ? "Struktur Backwardation (≥ 1,00) menandakan lonjakan permintaan lindung nilai jangka pendek (1–5 hari) yang menaikkan risiko volatilitas harian pada indeks saham."
        : "Backwardation (≥ 1.00) signals acute short-term hedging demand (1–5D), elevating daily equity volatility risk."
      : deepContango
        ? isId
          ? "Struktur Contango dalam menandakan tekanan hedging jangka pendek rendah dan lingkungan ekuitas yang tenang."
          : "Steep Contango reflects subdued near-term hedging demand and a calm equity backdrop."
        : isId
          ? "Struktur kurva volatilitas VIX berada pada kemiringan normal."
          : "VIX volatility term structure sits at a normal slope."

    const headline = isId
      ? `Rasio VIX9D/VIX berada di ${fmtNum(v, 2, inp.lang)}×${joinParens([dir])}. ${condImpl}`
      : `VIX9D/VIX ratio stands at ${fmtNum(v, 2, inp.lang)}×${joinParens([dir])}. ${condImpl}`
    const watchNextId = backwardation
      ? "Pantau penurunan rasio VIX9D/VIX kembali di bawah 1,00× (Contango) sebelum menambah risiko ekuitas."
      : deepContango
        ? "Pantau lonjakan rasio menembus 0,95×–1,00× sebagai sinyal awal kenaikan permintaan hedging jangka pendek."
        : "Pantau penembusan rasio ≥ 1,00× (Backwardation) atau turun < 0,85× (Contango dalam)."
    const watchNextEn = backwardation
      ? "Watch for VIX9D/VIX dropping back below 1.00× (Contango) before adding equity risk."
      : deepContango
        ? "Watch for the ratio spiking toward 0.95×–1.00× as an early signal of rising near-term hedging."
        : "Watch for a break ≥ 1.00× (Backwardation) or compression < 0.85× (steep Contango)."
    return { headline, severity, watchNextId, watchNextEn }
  },

  MOVE: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data MOVE Bond Volatility belum tersedia." : "MOVE bond volatility data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau indeks MOVE terhadap ambang stres ≥ 115 dan zona tenang ≤ 85.",
        watchNextEn: "Watch the MOVE index against the ≥ 115 stress threshold and ≤ 85 calm zone."
      }
    }
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, "index", inp.deltaWindowLabel, inp.lang)
    const stress = v >= 115 || (inp.delta !== null && inp.delta >= 15)
    const calm = v <= 85
    const severity: VerdictSeverity = stress ? "stress" : calm ? "calm" : "watch"
    const condImpl = stress
      ? isId
        ? "Volatilitas obligasi Treasury yang tinggi memperketat kolateral lintas pasar dan meningkatkan risiko pelemahan ekuitas serta unwind carry USDJPY."
        : "Elevated Treasury volatility tightens cross-market collateral and raises equity drawdown and USDJPY carry-unwind risk."
      : calm
        ? isId
          ? "Volatilitas pasar obligasi rendah menstabilkan biaya diskonto dan mendukung strategi carry serta aset berisiko."
          : "Subdued bond volatility stabilizes discount rates and supports carry strategies and risk assets."
        : isId
          ? "Volatilitas obligasi Treasury berada di rentang moderat tanpa tekanan kolateral akut."
          : "Treasury volatility sits in a moderate range without acute collateral stress."

    const headline = isId
      ? `Indeks Volatilitas Obligasi MOVE berada di ${fmtNum(v, 1, inp.lang)}${joinParens([band, dir])}. ${condImpl}`
      : `ICE BofA MOVE bond volatility sits at ${fmtNum(v, 1, inp.lang)}${joinParens([band, dir])}. ${condImpl}`
    const watchNextId = stress
      ? "Pantau penurunan MOVE di bawah 100–115 untuk menstabilkan kolateral obligasi dan carry FX."
      : calm
        ? "Pantau lonjakan MOVE menembus 100 atau kenaikan Δ ≥ +15 poin menjelang rilis suku bunga."
        : "Pantau penembusan MOVE ≥ 115 (stres kolateral) atau penurunan ≤ 85 (tenang)."
    const watchNextEn = stress
      ? "Watch for MOVE subsiding below 100–115 to stabilize Treasury collateral and FX carry trades."
      : calm
        ? "Watch for MOVE breaking above 100 or surging ≥ +15 pts ahead of key rate events."
        : "Watch for MOVE breaking ≥ 115 (collateral stress) or falling ≤ 85 (calm)."
    return { headline, severity, watchNextId, watchNextEn }
  },

  SKEW: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data CBOE SKEW belum tersedia." : "CBOE SKEW data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau CBOE SKEW terhadap zona hedging tinggi ≥ 148 dan rendah ≤ 125.",
        watchNextEn: "Watch CBOE SKEW against the ≥ 148 heavy-hedging and ≤ 125 low-hedging thresholds."
      }
    }
    const dir = fmtDeltaClause(inp.delta, "index", inp.deltaWindowLabel, inp.lang)
    const high = v >= 148
    const low = v <= 125
    const severity: VerdictSeverity = high ? "watch" : low ? "calm" : "calm"
    const condImpl = high
      ? isId
        ? "Institusi membayar premi tinggi untuk proteksi penurunan tajam (OTM put), menandakan lindung nilai risiko ekor aktif di S&P 500."
        : "Institutions are paying elevated premia for OTM put protection, indicating active left-tail hedging in S&P 500."
      : low
        ? isId
          ? "Permintaan proteksi ekor kiri rendah, mencerminkan ekspektasi risiko penurunan ekstrem yang terbatas."
          : "Demand for left-tail protection is low, reflecting limited pricing of extreme equity drawdowns."
        : isId
          ? "Pricing proteksi risiko ekor berada pada tingkat historis wajar."
          : "Tail-risk protection pricing sits near historical norms."

    const headline = isId
      ? `CBOE SKEW berada di ${fmtNum(v, 1, inp.lang)}${joinParens([dir])}. ${condImpl}`
      : `CBOE SKEW stands at ${fmtNum(v, 1, inp.lang)}${joinParens([dir])}. ${condImpl}`
    const watchNextId = high
      ? "Pantau apakah SKEW tetap ≥ 148 disertai kenaikan VIX9D/VIX ≥ 1,00× sebagai konfirmasi stres ekuitas."
      : "Pantau kenaikan CBOE SKEW ≥ 148 sebagai indikasi akumulasi proteksi put OTM institusi."
    const watchNextEn = high
      ? "Watch whether SKEW stays ≥ 148 alongside VIX9D/VIX ≥ 1.00× to confirm active equity stress."
      : "Watch for CBOE SKEW climbing ≥ 148 as a sign of institutional OTM put accumulation."
    return { headline, severity, watchNextId, watchNextEn }
  },

  CVOL_SKEW: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data CME CVOL Skew belum tersedia." : "CME CVOL skew data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau CME CVOL Skew terhadap ambang CALL_SKEW (≥ +1,50) dan PUT_SKEW (≤ −1,50).",
        watchNextEn: "Watch CME CVOL Skew against the CALL_SKEW (≥ +1.50) and PUT_SKEW (≤ −1.50) thresholds."
      }
    }
    const asset = strExtra(inp.extra, "symbol") ?? inp.label ?? "CME"
    const regime = (inp.state ?? (v >= 1.5 ? "CALL_SKEW" : v <= -1.5 ? "PUT_SKEW" : "BALANCED")).toUpperCase()
    const severity: VerdictSeverity =
      regime === "CALL_SKEW" ? "opportunity" : regime === "PUT_SKEW" ? "watch" : "calm"
    const condImpl =
      regime === "CALL_SKEW"
        ? isId
          ? "Permintaan opsi beli sisi atas lebih tinggi daripada opsi jual, mencerminkan ekspektasi risiko kenaikan harga."
          : "Upside call demand exceeds downside put demand, reflecting asymmetric upside pricing."
        : regime === "PUT_SKEW"
          ? isId
            ? "Pasar membayar premi lebih mahal untuk proteksi penurunan, menandakan sikap defensif pada opsi jangka pendek."
            : "Markets are paying higher premia for downside protection, signaling defensive short-term option positioning."
          : isId
            ? "Distribusi volatilitas opsi sisi atas dan sisi bawah berada dalam keseimbangan."
            : "Upside and downside option volatility pricing remains balanced."

    const headline = isId
      ? `CME CVOL Skew ${asset} berada di ${fmtSigned(v, 2, inp.lang)} (${regime}). ${condImpl}`
      : `CME CVOL Skew for ${asset} sits at ${fmtSigned(v, 2, inp.lang)} (${regime}). ${condImpl}`
    const watchNextId =
      regime === "CALL_SKEW"
        ? "Pantau apakah skew bertahan ≥ +1,50 tanpa memicu jenuh beli atau berbalik di bawah +0,50."
        : regime === "PUT_SKEW"
          ? "Pantau pemulihan skew di atas −1,50 untuk mengonfirmasi meredanya permintaan proteksi penurunan."
          : "Pantau pergeseran skew menembus +1,50 (CALL_SKEW) atau −1,50 (PUT_SKEW)."
    const watchNextEn =
      regime === "CALL_SKEW"
        ? "Watch whether skew holds ≥ +1.50 or fades back below +0.50 as upside call demand cools."
        : regime === "PUT_SKEW"
          ? "Watch for skew recovering above −1.50 to confirm easing downside protection demand."
          : "Watch for skew breaking above +1.50 (CALL_SKEW) or below −1.50 (PUT_SKEW)."
    return { headline, severity, watchNextId, watchNextEn }
  },

  YIELD_DIFF_2Y: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data selisih yield 2Y belum tersedia." : "2Y sovereign yield spread data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau pergeseran selisih yield 2Y melampaui ±12 bp sebagai katalis arah FX utama.",
        watchNextEn: "Watch 2Y yield differential shifts beyond ±12 bp as a primary directional FX catalyst."
      }
    }
    const pairLabel = inp.label ?? "US−Global 2Y"
    const dir = fmtDeltaClause(inp.delta, "bp", inp.deltaWindowLabel, inp.lang)
    const chg = inp.delta ?? 0
    const widening = chg >= 12
    const narrowing = chg <= -12
    const severity: VerdictSeverity = widening || narrowing ? "watch" : "calm"
    const condImpl = widening
      ? isId
        ? "Pelebaran keunggulan imbal hasil AS menopang arus modal ke USD dan membebani mata uang lawan."
        : "Widening US rate advantage supports capital flows into USD and weighs on counterpart FX."
      : narrowing
        ? isId
          ? "Penyempitan selisih imbal hasil AS mengurangi daya tarik carry USD dan memberi ruang penguatan bagi mata uang lawan."
          : "Narrowing US yield advantage reduces USD carry appeal and opens upside room for counterpart FX."
        : isId
          ? "Selisih imbal hasil obligasi 2Y bergerak stabil tanpa katalis arah baru bagi FX."
          : "2Y sovereign yield differentials remain stable without a fresh directional FX catalyst."

    const headline = isId
      ? `Selisih yield 2Y ${pairLabel} berada di ${fmtSigned(v, 0, inp.lang)} bp${joinParens([dir])}. ${condImpl}`
      : `${pairLabel} 2Y yield differential stands at ${fmtSigned(v, 0, inp.lang)} bp${joinParens([dir])}. ${condImpl}`
    const watchNextId = widening
      ? "Pantau apakah keunggulan yield 2Y AS terus melebar atau berbalik menyempit ≤ −12 bp."
      : narrowing
        ? "Pantau kelanjutan penyempitan spread 2Y atau pembalikan ≥ +12 bp yang dapat menopang kembali DXY."
        : "Pantau pergerakan selisih yield 2Y ≥ +12 bp atau ≤ −12 bp setelah rilis bank sentral."
    const watchNextEn = widening
      ? "Watch whether the US 2Y yield advantage keeps widening or reverses ≤ −12 bp narrower."
      : narrowing
        ? "Watch for continued 2Y spread compression or a ≥ +12 bp rebound that could re-support DXY."
        : "Watch for 2Y yield spread moves ≥ +12 bp or ≤ −12 bp around central-bank releases."
    return { headline, severity, watchNextId, watchNextEn }
  },

  COPPER_GOLD: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data rasio Copper/Gold belum tersedia." : "Copper/Gold ratio data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau perubahan rasio Copper/Gold melampaui ±3,0% untuk mendeteksi rotasi siklus.",
        watchNextEn: "Watch Copper/Gold ratio swings beyond ±3.0% to detect cyclical vs. defensive rotation."
      }
    }
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, "%", inp.deltaWindowLabel, inp.lang)
    const d = inp.delta ?? 0
    const rising = d >= 3.0
    const falling = d <= -3.0
    const severity: VerdictSeverity = rising ? "opportunity" : falling ? "watch" : "calm"
    const condImpl = rising
      ? isId
        ? "Rotasi pro-pertumbuhan sedang berlangsung: logam industri mengungguli emas, mendukung tembaga, saham siklikal, dan imbal hasil obligasi lebih tinggi."
        : "Pro-growth rotation is underway: industrial metals are outperforming gold, supporting copper, cyclical equities, and higher yields."
      : falling
        ? isId
          ? "Rotasi defensif sedang mendominasi: emas mengungguli tembaga, menandakan kehati-hatian terhadap siklus manufaktur global."
          : "Defensive rotation dominates: gold is outperforming copper, signaling caution on global manufacturing growth."
        : isId
          ? "Keseimbangan antara logam industri dan logam defensif belum menunjukkan rotasi siklus baru."
          : "Balance between industrial and defensive metals shows no fresh cyclical rotation."

    const headline = isId
      ? `Rasio Copper/Gold berada di ${fmtNum(v, 3, inp.lang)}${joinParens([band, dir])}. ${condImpl}`
      : `Copper/Gold ratio stands at ${fmtNum(v, 3, inp.lang)}${joinParens([band, dir])}. ${condImpl}`
    const watchNextId = rising
      ? "Pantau apakah rasio mempertahankan kenaikan ≥ +3,0% dan diikuti penguatan PMI/CFNAI."
      : falling
        ? "Pantau stabilisasi rasio di atas penurunan −3,0% sebelum menambah eksposur logam industri."
        : "Pantau penembusan perubahan rasio ≥ +3,0% (pro-pertumbuhan) atau ≤ −3,0% (rotasi defensif)."
    const watchNextEn = rising
      ? "Watch whether the ratio sustains its ≥ +3.0% advance alongside firmer PMI/CFNAI data."
      : falling
        ? "Watch for the ratio stabilizing above −3.0% contraction before adding industrial-metal exposure."
        : "Watch for ratio moves breaking ≥ +3.0% (pro-growth) or ≤ −3.0% (defensive rotation)."
    return { headline, severity, watchNextId, watchNextEn }
  },

  COT_Z: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data CFTC COT Z-score belum tersedia." : "CFTC COT Z-score data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau CFTC COT Z-score terhadap ambang padat beli ≥ +1,80σ dan jenuh jual ≤ −1,50σ.",
        watchNextEn: "Watch CFTC COT Z-score against the ≥ +1.80σ crowded-long and ≤ −1.50σ washed-out thresholds."
      }
    }
    const asset = strExtra(inp.extra, "symbol") ?? inp.label ?? "COT"
    const dir = fmtDeltaClause(inp.delta, "z", inp.deltaWindowLabel, inp.lang)
    const crowdedLong = v >= 1.8
    const washedOut = v <= -1.5
    const constructive = v >= 0.4 && v < 1.8
    const severity: VerdictSeverity = crowdedLong ? "watch" : washedOut || constructive ? "opportunity" : "calm"
    const condImpl = crowdedLong
      ? isId
        ? "Posisi beli spekulan sangat padat (≥ +1,8σ), meningkatkan kerentanan terhadap aksi ambil untung jika katalis makro melemah."
        : "Speculator long positioning is crowded (≥ +1.8σ), raising pullback vulnerability if macro catalysts soften."
      : washedOut
        ? isId
          ? "Posisi spekulan berada pada titik jenuh jual (≤ −1,5σ), menciptakan ruang pantulan asimetris apabila tekanan jual mereda."
          : "Speculator positioning is washed out (≤ −1.5σ), creating asymmetric rebound potential once selling pressure abates."
        : constructive
          ? isId
            ? "Akumulasi spekulan mendukung tren naik tanpa mencapai kondisi jenuh beli ekstrem."
            : "Speculator accumulation supports the uptrend without reaching extreme crowded levels."
          : isId
            ? "Posisi spekulan berada di zona netral tanpa ekstrem crowding."
            : "Speculator positioning sits in neutral territory without crowding extremes."

    const headline = isId
      ? `CFTC COT Positioning ${asset} berada di z ${fmtSigned(v, 2, inp.lang)}σ${joinParens([dir])}. ${condImpl}`
      : `CFTC COT Positioning for ${asset} stands at z ${fmtSigned(v, 2, inp.lang)}σ${joinParens([dir])}. ${condImpl}`
    const watchNextId = crowdedLong
      ? "Pantau pengurangan posisi net-long di bawah +1,80σ atau divergensi harga jika katalis makro melemah."
      : washedOut
        ? "Pantau pembalikan arus beli di atas −1,50σ yang sering memicu short-covering rally."
        : constructive
          ? "Pantau apakah akumulasi mendekati zona padat ≥ +1,80σ atau turun di bawah 0,00σ."
          : "Pantau penembusan COT Z-score ≥ +0,40σ (akumulasi) atau ≤ −1,50σ (jenuh jual)."
    const watchNextEn = crowdedLong
      ? "Watch for net-long positioning cooling below +1.80σ or price divergence if macro catalysts soften."
      : washedOut
        ? "Watch for fresh buying lifting positioning above −1.50σ, which often sparks short-covering rallies."
        : constructive
          ? "Watch whether accumulation approaches the ≥ +1.80σ crowded zone or slips below 0.00σ."
          : "Watch for COT Z-score breaking ≥ +0.40σ (accumulation) or ≤ −1.50σ (washed out)."
    return { headline, severity, watchNextId, watchNextEn }
  },

  ETF_FLOW: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data arus Spot ETF belum tersedia." : "Spot ETF flow data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau arus bersih ETF spot harian dan akumulasi 5H untuk konfirmasi permintaan institusi.",
        watchNextEn: "Watch daily and 5D cumulative spot ETF net flows for institutional demand confirmation."
      }
    }
    const asset = strExtra(inp.extra, "symbol") ?? inp.label ?? "Spot ETF"
    const w = inp.deltaWindowLabel || (isId ? "5h" : "5d")
    const inflow = v > 0
    const outflow = v < 0
    const severity: VerdictSeverity = inflow ? "opportunity" : outflow ? "watch" : "calm"
    const condImpl = inflow
      ? isId
        ? "Arus dana masuk bersih menunjukkan permintaan fisik institusi yang aktif menopang harga spot."
        : "Net inflows indicate active institutional spot demand supporting underlying prices."
      : outflow
        ? isId
          ? "Arus dana keluar bersih menambah pasokan jual di pasar spot dan menahan laju kenaikan."
          : "Net outflows add spot supply pressure and cap upside momentum."
        : isId
          ? "Arus masuk dan keluar ETF spot seimbang tanpa dorongan arah baru."
          : "Spot ETF inflows and outflows remain balanced without fresh directional impulse."

    const headline = isId
      ? `Arus bersih ${asset} (${w}) tercatat ${fmtUnitValue(v, inp.unit, inp.lang)}. ${condImpl}`
      : `Net ${asset} flow (${w}) registers ${fmtUnitValue(v, inp.unit, inp.lang)}. ${condImpl}`
    const watchNextId = inflow
      ? "Pantau konsistensi arus masuk bersih positif selama 3–5 hari berturut-turut untuk konfirmasi tren spot."
      : outflow
        ? "Pantau berhentinya arus keluar bersih dan kembalinya arus masuk positif sebelum mengejar pantulan."
        : "Pantau kemunculan arus masuk atau keluar bersih signifikan untuk menentukan arah permintaan spot."
    const watchNextEn = inflow
      ? "Watch for 3–5 consecutive days of positive net inflows to confirm sustained spot accumulation."
      : outflow
        ? "Watch for net outflows to halt and flip positive before chasing spot rebounds."
        : "Watch for decisive net inflows or outflows to establish the next spot demand impulse."
    return { headline, severity, watchNextId, watchNextEn }
  },

  CME_VOI: (inp) => {
    const isId = inp.lang === "id"
    const quad = (inp.state ?? "NEUTRAL").toUpperCase()
    const asset = strExtra(inp.extra, "symbol") ?? inp.label ?? "CME Futures"
    const oiTxt = inp.value !== null ? ` (ΔOI ${fmtSigned(inp.value, 1, inp.lang)}%)` : ""
    let severity: VerdictSeverity = "calm"
    let condImpl: string
    let watchNextId: string
    let watchNextEn: string
    if (quad === "NEW_LONGS" || quad === "LONG_BUILD") {
      severity = "opportunity"
      condImpl = isId
        ? "Harga naik diikuti penambahan Open Interest, mengonfirmasi masuknya posisi beli baru institusi."
        : "Rising price paired with expanding Open Interest confirms fresh institutional long accumulation."
      watchNextId = "Pantau apakah penambahan Open Interest (ΔOI > 0%) berlanjut tanpa lonjakan funding/crowding ekstrem."
      watchNextEn = "Watch whether Open Interest expansion (ΔOI > 0%) persists without triggering extreme crowding."
    } else if (quad === "NEW_SHORTS" || quad === "SHORT_BUILD") {
      severity = "stress"
      condImpl = isId
        ? "Harga turun diikuti penambahan Open Interest, menandakan pembangunan posisi jual baru yang aktif."
        : "Falling price paired with rising Open Interest signals active new short buildup."
      watchNextId = "Pantau penurunan ΔOI atau pembalikan harga naik untuk mendeteksi potensi short covering."
      watchNextEn = "Watch for ΔOI slowing or price reclaiming resistance to detect potential short covering."
    } else if (quad === "SHORT_COVERING") {
      severity = "watch"
      condImpl = isId
        ? "Kenaikan harga disertai penurunan Open Interest, menandakan reli digerakkan penutupan posisi short sehingga rawan kehabisan tenaga."
        : "Rising price alongside declining Open Interest indicates a short-covering rally that lacks fresh long conviction."
      watchNextId = "Pantau apakah kenaikan harga mulai menarik ΔOI positif (NEW_LONGS) atau kehabisan tenaga."
      watchNextEn = "Watch whether rising prices begin attracting positive ΔOI (NEW_LONGS) or stall out."
    } else if (quad === "LONG_LIQUIDATION") {
      severity = "watch"
      condImpl = isId
        ? "Penurunan harga disertai penurunan Open Interest menandakan likuidasi posisi beli lama; tekanan jual berpotensi mereda setelah leverage bersih."
        : "Falling price alongside declining Open Interest signals long liquidation; selling pressure tends to ease once leverage clears."
      watchNextId = "Pantau stabilisasi ΔOI mendekati 0% sebagai tanda leverage beli berlebih telah tersapu bersih."
      watchNextEn = "Watch for ΔOI stabilizing near 0% to confirm excess long leverage has cleared."
    } else {
      condImpl = isId
        ? "Aliran volume dan Open Interest kontrak berjangka CME bergerak seimbang."
        : "CME futures volume and Open Interest flows remain balanced."
      watchNextId = "Pantau pergeseran kuadran menuju NEW_LONGS atau NEW_SHORTS dengan perubahan OI signifikan."
      watchNextEn = "Watch for a quadrant shift into NEW_LONGS or NEW_SHORTS backed by decisive OI changes."
    }

    const headline = isId
      ? `Aliran CME Futures ${asset} berada di kuadran ${quad}${oiTxt}. ${condImpl}`
      : `CME Futures flow for ${asset} sits in the ${quad} quadrant${oiTxt}. ${condImpl}`
    return { headline, severity, watchNextId, watchNextEn }
  },

  OPTIONS_PCR: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data CME Options PCR belum tersedia." : "CME Options PCR data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau rasio Put/Call OI terhadap ambang put-heavy ≥ 1,35 dan call-heavy ≤ 0,65.",
        watchNextEn: "Watch Options Put/Call OI ratio against the ≥ 1.35 put-heavy and ≤ 0.65 call-heavy thresholds."
      }
    }
    const asset = strExtra(inp.extra, "symbol") ?? inp.label ?? "CME"
    const maxPain = numExtra(inp.extra, "maxPain")
    const mpPart = maxPain !== null ? `, Max Pain ${fmtNum(maxPain, 0, inp.lang)}` : ""
    const putHeavy = v >= 1.35
    const callHeavy = v <= 0.65
    const severity: VerdictSeverity = putHeavy ? "watch" : callHeavy ? "opportunity" : "calm"
    const condImpl = putHeavy
      ? isId
        ? "Dominasi Open Interest Put menandakan perlindungan sisi bawah yang tebal dari pelaku opsi."
        : "Heavy Put Open Interest signals substantial downside hedging among options participants."
      : callHeavy
        ? isId
          ? "Dominasi Open Interest Call mencerminkan struktur positioning opsi yang konstruktif di sisi atas."
          : "Call-heavy Open Interest reflects constructive upside options positioning."
        : isId
          ? "Keseimbangan Put/Call Open Interest tidak menunjukkan bias lindung nilai ekstrem."
          : "Balanced Put/Call Open Interest shows no extreme hedging skew."

    const headline = isId
      ? `Rasio Put/Call OI Opsi ${asset} berada di ${fmtNum(v, 2, inp.lang)}${mpPart}. ${condImpl}`
      : `Options Put/Call OI Ratio for ${asset} stands at ${fmtNum(v, 2, inp.lang)}${mpPart}. ${condImpl}`
    const watchNextId = putHeavy
      ? "Pantau penurunan PCR di bawah 1,35 atau pergerakan harga di sekitar level Max Pain menjelang kedaluwarsa."
      : callHeavy
        ? "Pantau apakah PCR bertahan ≤ 0,65 atau memantul di atas 0,80 seiring aksi ambil untung."
        : "Pantau penembusan PCR ≥ 1,35 (hedging defensif) atau ≤ 0,65 (dominasi call)."
    const watchNextEn = putHeavy
      ? "Watch for PCR easing below 1.35 or price pinning near Max Pain into options expiry."
      : callHeavy
        ? "Watch whether PCR stays ≤ 0.65 or rebounds above 0.80 on profit-taking."
        : "Watch for PCR breaking ≥ 1.35 (defensive hedging) or ≤ 0.65 (call dominance)."
    return { headline, severity, watchNextId, watchNextEn }
  },

  CRYPTO_FUNDING: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data funding perpetual kripto belum tersedia." : "Crypto perpetual funding data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau funding rate perpetual terhadap ambang panas ≥ +0,050% dan negatif ≤ −0,020%.",
        watchNextEn: "Watch perpetual funding rates against the ≥ +0.050% crowded-long and ≤ −0.020% negative thresholds."
      }
    }
    const asset = strExtra(inp.extra, "symbol") ?? inp.label ?? "Crypto Perp"
    const crowdedLong = v >= 0.05
    const negative = v <= -0.02
    const severity: VerdictSeverity = crowdedLong ? "watch" : negative ? "opportunity" : "calm"
    const condImpl = crowdedLong
      ? isId
        ? "Biaya funding positif tinggi menandakan leverage beli padat dan meningkatkan risiko likuidasi long jika momentum melambat."
        : "Elevated positive funding signals crowded long leverage and heightens long-squeeze risk if momentum stalls."
      : negative
        ? isId
          ? "Funding negatif menandakan posisi short mendominasi derivatif, membuka risiko short squeeze bila arus spot masuk."
          : "Negative funding indicates short-heavy derivatives positioning, creating short-squeeze risk if spot demand returns."
        : isId
          ? "Leverage pasar derivatif kripto berada pada tingkat sehat tanpa crowding ekstrem."
          : "Crypto derivatives leverage remains healthy without extreme crowding."

    const headline = isId
      ? `Funding rate perpetual ${asset} berada di ${fmtSigned(v, 3, inp.lang)}%. ${condImpl}`
      : `Perpetual funding rate for ${asset} sits at ${fmtSigned(v, 3, inp.lang)}%. ${condImpl}`
    const watchNextId = crowdedLong
      ? "Pantau pendinginan funding di bawah +0,030% atau kenaikan likuidasi long jika harga gagal menembus resistensi."
      : negative
        ? "Pantau pembalikan arus ETF spot positif yang dapat memicu short squeeze saat funding ≤ −0,020%."
        : "Pantau lonjakan funding ≥ +0,050% (leverage padat) atau penurunan ≤ −0,020% (bias short)."
    const watchNextEn = crowdedLong
      ? "Watch for funding cooling below +0.030% or rising long liquidations if spot stalls at resistance."
      : negative
        ? "Watch for positive spot ETF inflows that can trigger a short squeeze while funding is ≤ −0.020%."
        : "Watch for funding spiking ≥ +0.050% (crowded longs) or dropping ≤ −0.020% (short skew)."
    return { headline, severity, watchNextId, watchNextEn }
  },

  FINRA_SHORT: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data FINRA Short Volume belum tersedia." : "FINRA short volume data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau rasio short dark-pool FINRA terhadap ambang tinggi ≥ 58% dan rendah ≤ 44%.",
        watchNextEn: "Watch FINRA dark-pool short ratio against the ≥ 58% elevated and ≤ 44% subdued thresholds."
      }
    }
    const sym = strExtra(inp.extra, "symbol") ?? inp.label ?? "ETF"
    const dir = fmtDeltaClause(inp.delta, "%", inp.deltaWindowLabel, inp.lang)
    const high = v >= 58
    const low = v <= 44
    const severity: VerdictSeverity = high ? "watch" : low ? "opportunity" : "calm"
    const condImpl = high
      ? isId
        ? "Porsi transaksi short off-exchange tinggi (≥ 58%), menandakan lindung nilai atau distribusi aktif institusi."
        : "Off-exchange short volume share is elevated (≥ 58%), signaling active institutional hedging or distribution."
      : low
        ? isId
          ? "Porsi short dark-pool rendah (≤ 44%), menunjukkan tekanan jual lindung nilai terbatas."
          : "Dark-pool short share is subdued (≤ 44%), indicating limited hedging sell pressure."
        : isId
          ? "Rasio volume short dark-pool berada pada kisaran transaksi normal."
          : "Dark-pool short volume ratio sits within normal trading bounds."

    const headline = isId
      ? `FINRA Dark-Pool Short Ratio ${sym} berada di ${fmtNum(v, 1, inp.lang)}%${joinParens([dir])}. ${condImpl}`
      : `FINRA Dark-Pool Short Ratio for ${sym} stands at ${fmtNum(v, 1, inp.lang)}%${joinParens([dir])}. ${condImpl}`
    const watchNextId = high
      ? "Pantau penurunan rasio short di bawah 55% sebagai konfirmasi meredanya distribusi institusi."
      : low
        ? "Pantau apakah rasio bertahan ≤ 44% atau kembali naik melewati 50% pada reli."
        : "Pantau penembusan rasio ≥ 58% (distribusi) atau ≤ 44% (tekanan jual rendah)."
    const watchNextEn = high
      ? "Watch for the short ratio dropping below 55% to confirm easing institutional distribution."
      : low
        ? "Watch whether the ratio holds ≤ 44% or climbs back above 50% on rallies."
        : "Watch for the ratio breaking ≥ 58% (distribution) or ≤ 44% (subdued sell pressure)."
    return { headline, severity, watchNextId, watchNextEn }
  },

  TREASURY_AUCTION: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data lelang Treasury AS belum tersedia." : "US Treasury auction data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau Bid-to-Cover lelang Treasury terhadap ambang lemah < 2,25× dan solid ≥ 2,60×.",
        watchNextEn: "Watch Treasury auction Bid-to-Cover against the < 2.25× weak and ≥ 2.60× strong thresholds."
      }
    }
    const tenor = strExtra(inp.extra, "tenor") ?? inp.label ?? "Treasury"
    const weak = v < 2.25
    const strong = v >= 2.6
    const severity: VerdictSeverity = weak ? "stress" : strong ? "opportunity" : "calm"
    const condImpl = weak
      ? isId
        ? "Permintaan lelang lemah (< 2,25×) memaksa dealer menyerap pasokan tambahan, mendorong yield obligasi naik dan menekan aset durasi panjang."
        : "Weak auction demand (< 2.25×) leaves dealers absorbing excess supply, pushing yields higher and pressuring long-duration assets."
      : strong
        ? isId
          ? "Permintaan lelang solid (≥ 2,60×) menandakan serapan investor tinggi terhadap obligasi AS dan meredam tekanan kenaikan yield."
          : "Solid auction demand (≥ 2.60×) confirms strong investor absorption and eases upward yield pressure."
        : isId
          ? "Serapan lelang Treasury berada di kisaran historis wajar tanpa tekanan pasokan."
          : "Treasury auction absorption sits near historical norms without supply indigestion."

    const headline = isId
      ? `Bid-to-Cover lelang ${tenor} tercatat ${fmtNum(v, 2, inp.lang)}×. ${condImpl}`
      : `${tenor} auction Bid-to-Cover came in at ${fmtNum(v, 2, inp.lang)}×. ${condImpl}`
    const watchNextId = weak
      ? "Pantau lelang tenor berikutnya kembali ≥ 2,40× untuk meredakan tekanan kenaikan yield."
      : strong
        ? "Pantau konsistensi Bid-to-Cover ≥ 2,50× pada lelang berdurasi panjang (10Y/30Y)."
        : "Pantau jika Bid-to-Cover turun < 2,25× (stres pasokan) atau naik ≥ 2,60× (serapan kuat)."
    const watchNextEn = weak
      ? "Watch for the next tenor auction recovering ≥ 2.40× to ease upward yield pressure."
      : strong
        ? "Watch for Bid-to-Cover holding ≥ 2.50× across upcoming long-duration (10Y/30Y) auctions."
        : "Watch for Bid-to-Cover slipping < 2.25× (supply indigestion) or rising ≥ 2.60× (strong absorption)."
    return { headline, severity, watchNextId, watchNextEn }
  }
}

function inferPolarity(input: VerdictInput): MetricPolarity {
  if (input.polarity) return input.polarity
  const id = input.metricId.toUpperCase()
  const block = (input.block ?? "").toUpperCase()
  if (
    id.includes("VIX") ||
    id.includes("OAS") ||
    id.includes("GPR") ||
    id.includes("UNRATE") ||
    id.includes("ICSA") ||
    id.includes("CCSA") ||
    id.includes("ANFCI") ||
    id.includes("CMDI") ||
    id.includes("EBP") ||
    id.includes("DRTS") ||
    id.includes("MOVE") ||
    id.includes("DFII") ||
    id.includes("DGS")
  ) {
    return "higher_tighter"
  }
  if (
    id.includes("WALCL") ||
    id.includes("WRESBAL") ||
    id.includes("M2") ||
    id.includes("CFNAI") ||
    id.includes("INDPRO") ||
    id.includes("PAYEMS") ||
    id.includes("GDPNOW") ||
    id.includes("BREADTH")
  ) {
    return "higher_looser"
  }
  if (block === "F" || block === "STRESS" || block === "CREDIT") {
    return "higher_tighter"
  }
  if (block === "D" || block === "E" || block === "LIQUIDITY" || block === "GROWTH") {
    return "higher_looser"
  }
  return "neutral"
}

function buildTierBFallback(
  inp: VerdictInput,
  allowStats: boolean
): {
  readonly headline: string
  readonly severity: VerdictSeverity
  readonly watchNextId: string
  readonly watchNextEn: string
} {
  const isId = inp.lang === "id"
  const name = inp.label ?? inp.metricId
  if (inp.value === null || !Number.isFinite(inp.value)) {
    return {
      headline: isId
        ? `Observasi terbaru untuk ${name} belum tersedia.`
        : `Latest observation for ${name} is unavailable.`,
      severity: "watch",
      watchNextId: `Pantau sinkronisasi observasi terbaru ${name} dan bandingkan terhadap norma historis saat data tersedia.`,
      watchNextEn: `Watch for the next ${name} observation sync and evaluate against historical norms once available.`
    }
  }

  const valStr = fmtUnitValue(inp.value, inp.unit, inp.lang)
  const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
  const dir = fmtDeltaClause(inp.delta, inp.unit, inp.deltaWindowLabel, inp.lang)
  const polarity = inferPolarity(inp)

  const highZone =
    allowStats &&
    ((inp.percentile !== null && inp.percentile !== undefined && inp.percentile >= 80) ||
      (inp.zScore !== null && inp.zScore !== undefined && inp.zScore >= 1.0))
  const lowZone =
    allowStats &&
    ((inp.percentile !== null && inp.percentile !== undefined && inp.percentile <= 20) ||
      (inp.zScore !== null && inp.zScore !== undefined && inp.zScore <= -1.0))

  let severity: VerdictSeverity = "calm"
  let implication: string

  if (polarity === "higher_tighter") {
    if (highZone) {
      severity = "stress"
      implication = isId
        ? "Pembacaan berada di zona atas historis, mengindikasikan tekanan kondisi keuangan lebih ketat bagi aset berisiko."
        : "Reading sits in the upper historical band, indicating tighter financial conditions for risk assets."
    } else if (lowZone) {
      severity = "opportunity"
      implication = isId
        ? "Pembacaan berada di zona bawah historis, mencerminkan tekanan rendah yang mendukung selera risiko."
        : "Reading sits in the lower historical band, reflecting subdued pressure supportive of risk appetite."
    } else {
      implication = isId
        ? "Pembacaan berada di rentang historis normal tanpa sinyal tekanan ekstrem."
        : "Reading remains within its normal historical range without extreme stress signals."
    }
  } else if (polarity === "higher_looser") {
    if (highZone) {
      severity = "opportunity"
      implication = isId
        ? "Pembacaan berada di zona atas historis, mencerminkan dukungan ekspansi bagi aset siklikal dan risiko."
        : "Reading sits in the upper historical band, reflecting expansionary support for cyclical and risk assets."
    } else if (lowZone) {
      severity = "stress"
      implication = isId
        ? "Pembacaan berada di zona bawah historis, menandakan pelemahan momentum yang menuntut kewaspadaan defensif."
        : "Reading sits in the lower historical band, signaling weakened momentum that warrants defensive caution."
    } else {
      implication = isId
        ? "Pembacaan berada di rentang historis normal tanpa perubahan tren struktural."
        : "Reading sits within its normal historical range without a structural trend break."
    }
  } else {
    severity = highZone || lowZone ? "watch" : "calm"
    implication = highZone
      ? isId
        ? "Pembacaan berada di kuartil atas rentang historis sehingga layak dipantau terhadap konfirmasi perubahan rezim."
        : "Reading sits in the upper historical quartile and warrants monitoring for regime confirmation."
      : lowZone
        ? isId
          ? "Pembacaan berada di kuartil bawah rentang historis sehingga layak dipantau terhadap potensi pembalikan."
          : "Reading sits in the lower historical quartile and warrants monitoring for mean-reversion risk."
        : isId
          ? "Pembacaan berada di rentang historis normal dengan arah pergerakan moderat."
          : "Reading remains within its normal historical band with moderate directional velocity."
  }

  const headline = isId
    ? `${name} berada di ${valStr}${joinParens([band, dir])}. ${implication}`
    : `${name} stands at ${valStr}${joinParens([band, dir])}. ${implication}`
  const watchNextId = highZone
    ? "Pantau apakah pembacaan bertahan di persentil ≥ 80 (z ≥ +1,00σ) atau mulai turun kembali ke rentang normal."
    : lowZone
      ? "Pantau apakah pembacaan bertahan di persentil ≤ 20 (z ≤ −1,00σ) atau memantul kembali ke rentang tengah."
      : "Pantau penembusan batas atas persentil ≥ 80 (z ≥ +1,00σ) atau batas bawah ≤ 20 (z ≤ −1,00σ)."
  const watchNextEn = highZone
    ? "Watch whether readings hold at ≥ 80th percentile (z ≥ +1.00σ) or mean-revert toward normal bands."
    : lowZone
      ? "Watch whether readings hold at ≤ 20th percentile (z ≤ −1.00σ) or rebound toward the mid-range."
      : "Watch for a breakout above the 80th percentile (z ≥ +1.00σ) or below the 20th percentile (z ≤ −1.00σ)."
  return { headline, severity, watchNextId, watchNextEn }
}

export function generateLiveVerdict(input: VerdictInput): LiveVerdict {
  const staleness = checkMetricStaleness(input.asOf, input.freq, input.lang, input.nowUtc)
  const minObsInsufficient = isMinObsInsufficient(input.nObs, input.minObsWindow)
  const allowStats = !minObsInsufficient

  const minObsNote = minObsInsufficient
    ? input.lang === "id"
      ? `Riwayat observasi (${input.nObs}/${input.minObsWindow}) di bawah batas minimum 80%; statistik Z-score dan persentil disembunyikan.`
      : `Observation depth (${input.nObs}/${input.minObsWindow}) is below the 80% minimum threshold; Z-score and percentile clauses omitted.`
    : null

  const simulationNote = buildSimulationNote(input.simulationMeta, input.lang)
  const key = normalizeMetricKey(input.metricId)
  const rule: TierARule | undefined = TIER_A_RULES[key]
  const isTierA = rule !== undefined

  const core = isTierA
    ? rule(input, { allowStats, isStale: staleness.isStale })
    : buildTierBFallback(input, allowStats)

  const severity: VerdictSeverity =
    staleness.isStale && core.severity === "opportunity" ? "watch" : core.severity

  return {
    headline: core.headline,
    severity,
    staleWarning: staleness.warning,
    simulationNote,
    minObsNote,
    tier: isTierA ? "A" : "B",
    watchNextId: core.watchNextId,
    watchNextEn: core.watchNextEn
  }
}

export const TIER_A_METRIC_KEYS: readonly string[] = Object.keys(TIER_A_RULES)
