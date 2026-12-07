import type { WatchDomainRawRow } from "@/lib/api"

export const COT_CONTRACT_LABELS: Record<string, string> = {
  "020601": "US 30Y Treasury Bond (ZB)",
  "020604": "US Ultra Treasury Bond (UB)",
  "022651": "ULSD Heating Oil (HO)",
  "023651": "Natural Gas Henry Hub (NG)",
  "042601": "US 2Y Treasury Note (ZT)",
  "043602": "US 10Y Treasury Note (ZN)",
  "044601": "US 5Y Treasury Note (ZF)",
  "067651": "WTI Crude Oil (CL)",
  "06765T": "Brent Crude Oil (BZ)",
  "076651": "Platinum (PL)",
  "084691": "Silver (SI)",
  "085691": "Copper Legacy (HG)",
  "085692": "Copper (HG)",
  "088691": "Gold (GC)",
  "090741": "Canadian Dollar (6C)",
  "092741": "Swiss Franc (6S)",
  "095741": "Mexican Peso (6M)",
  "096742": "British Pound (6B)",
  "097741": "Japanese Yen (6J)",
  "098662": "US Dollar Index (DXY)",
  "099741": "Euro FX (6E)",
  "111659": "RBOB Gasoline (RB)",
  "112741": "New Zealand Dollar (6N)",
  "1170E1": "CBOE VIX Futures (VX)",
  "12460+": "Dow Jones Consolidated (YM)",
  "124603": "Dow Jones Mini (YM)",
  "133741": "Bitcoin CME (BTC)",
  "134741": "3-Month SOFR (SR3)",
  "13874+": "S&P 500 Consolidated (ES)",
  "13874A": "S&P 500 E-mini (ES)",
  "146021": "Ether CME (ETH)",
  "146022": "Micro Ether CME (MET)",
  "20974+": "Nasdaq-100 Consolidated (NQ)",
  "209742": "Nasdaq-100 E-mini (NQ)",
  "209747": "Micro Nasdaq-100 (MNQ)",
  "232741": "Australian Dollar (6A)",
  "239742": "Russell 2000 E-mini (RTY)",
  "239747": "Micro Russell 2000 (M2K)"
}

export const INVERSE_COT_CONTRACTS: Readonly<
  Record<string, { readonly futures: string; readonly ccy: string; readonly spot: string }>
> = {
  "097741": { futures: "6J", ccy: "JPY", spot: "USDJPY" },
  "090741": { futures: "6C", ccy: "CAD", spot: "USDCAD" },
  "092741": { futures: "6S", ccy: "CHF", spot: "USDCHF" }
}

export function formatContractLabel(code: string): string {
  const clean = code.trim()
  const name = COT_CONTRACT_LABELS[clean] ?? COT_CONTRACT_LABELS[clean.toUpperCase()]
  return name ? `${name} · ${clean}` : `CFTC Contract ${clean}`
}

export const COT_CATEGORY_META: Record<
  string,
  {
    readonly label: string
    readonly glossary?: string
    readonly bucket: "SPEC" | "COMM" | "OTHER"
    readonly meaningId: string
    readonly meaningEn: string
  }
> = {
  am: {
    label: "Asset Manager (TFF)",
    glossary: "cot_asset_manager",
    bucket: "SPEC",
    meaningId: "Dana pensiun & institusi jangka panjang (tren struktural lambat).",
    meaningEn: "Pension & long-only institutional managers (slow structural trend)."
  },
  lev: {
    label: "Leveraged Funds (TFF)",
    glossary: "cot_leveraged_funds",
    bucket: "SPEC",
    meaningId: "Hedge fund & CTA aktif (cepat ikut momentum, rawan squeeze saat ekstrem).",
    meaningEn: "Hedge funds & CTAs (fast momentum, squeeze-prone at extremes)."
  },
  dealer: {
    label: "Dealer / Intermediary (TFF)",
    glossary: "cot_swap_dealer",
    bucket: "COMM",
    meaningId: "Bank penyedia likuiditas & lawan transaksi klien institusi.",
    meaningEn: "Liquidity-providing banks hedging client flows."
  },
  mm: {
    label: "Managed Money (Disagg)",
    glossary: "cot_managed_money",
    bucket: "SPEC",
    meaningId: "Spekulan komoditas & CTA tren (penggerak momentum & sumber crowding).",
    meaningEn: "Commodity funds & CTAs (trend drivers and crowding gauge)."
  },
  prod: {
    label: "Producer / Merchant (Disagg)",
    glossary: "cot_producer_commercial",
    bucket: "COMM",
    meaningId: "Tambang/kilang fisik (hedger komersial, contrarian di harga ekstrem).",
    meaningEn: "Physical miners/refiners hedging production (contrarian at extremes)."
  },
  swap: {
    label: "Swap Dealer (Disagg)",
    glossary: "cot_swap_dealer",
    bucket: "COMM",
    meaningId: "Bank dealer OTC/ETF (sinyal penting bila bergeser tajam saat Managed Money diam).",
    meaningEn: "OTC/ETF swap dealers (key signal when shifting while Managed Money sits flat)."
  },
  noncomm: {
    label: "Non-Commercial / Speculators (Legacy)",
    glossary: "cot_managed_money",
    bucket: "SPEC",
    meaningId: "Dana spekulatif & CTA besar dalam format laporan CFTC Legacy.",
    meaningEn: "Large speculative funds and CTAs in CFTC Legacy report format."
  },
  comm: {
    label: "Commercial Hedgers (Legacy)",
    glossary: "cot_producer_commercial",
    bucket: "COMM",
    meaningId: "Hedger komersial / produsen dalam format laporan CFTC Legacy.",
    meaningEn: "Commercial hedgers and producers in CFTC Legacy report format."
  },
  other: {
    label: "Other Reportables",
    bucket: "OTHER",
    meaningId: "Pelaku besar non-institusi (family office, proprietary besar).",
    meaningEn: "Large non-fund reportable traders (family offices, prop firms)."
  },
  nonrep: {
    label: "Non-Reportables (Retail)",
    bucket: "OTHER",
    meaningId: "Trader kecil di bawah ambang lapor CFTC (sering jadi indikator contrarian).",
    meaningEn: "Small traders below CFTC thresholds (often contrarian at peaks)."
  }
}

export function rollingZ(values: readonly (number | null)[], windowSize = 52): (number | null)[] {
  return values.map((v, i) => {
    if (v === null) return null
    const start = Math.max(0, i - windowSize + 1)
    const slice = values.slice(start, i + 1).filter((x): x is number => x !== null)
    if (slice.length < 8) return null
    const mean = slice.reduce((a, b) => a + b, 0) / slice.length
    const variance = slice.reduce((a, b) => a + (b - mean) ** 2, 0) / slice.length
    const std = Math.sqrt(variance)
    if (std <= 1e-9) return 0
    return Number(((v - mean) / std).toFixed(2))
  })
}

export interface CotAnatomyRow {
  readonly code: string
  readonly category: string
  readonly glossary?: string
  readonly bucket: "SPEC" | "COMM" | "OTHER"
  readonly meaning: string
  readonly long: number
  readonly short: number
  readonly spread: number
  readonly net: number
  readonly netPctOi: number
  readonly changeNet: number | null
  readonly oi: number
  readonly top4Long: number | null
  readonly top4Short: number | null
  readonly reportDate: string
}

export interface CotHistoryPoint {
  readonly date: string
  readonly oi: number
  readonly specNet: number
  readonly commNet: number
  readonly specPctOi: number | null
  readonly commPctOi: number | null
  readonly amPctOi: number | null
  readonly levPctOi: number | null
  readonly mmPctOi: number | null
  readonly prodPctOi: number | null
  readonly swapPctOi: number | null
}

export interface CotZScorePoint {
  readonly date: string
  readonly specZ: number | null
  readonly secondZ: number | null
}

export interface CotComputedData {
  readonly latestAnatomy: readonly CotAnatomyRow[]
  readonly historySeries: readonly CotHistoryPoint[]
  readonly zScoreSeries: readonly CotZScorePoint[]
  readonly isFinancial: boolean
  readonly isLegacy: boolean
  readonly latestDate: string
}

export function computeCotData(
  rawRows: readonly WatchDomainRawRow[],
  targetEntity: string,
  cotScope: "combined" | "futures",
  isId: boolean
): CotComputedData {
  const entityRows = rawRows.filter((r) => r.entityKey === targetEntity)
  if (entityRows.length === 0) {
    return {
      latestAnatomy: [],
      historySeries: [],
      zScoreSeries: [],
      isFinancial: false,
      isLegacy: false,
      latestDate: ""
    }
  }
  const preferCombined = cotScope === "combined"
  const filtered = entityRows.filter((r) => {
    const rt = String(r.payloadJson.report_type ?? "")
    const isComb = rt.endsWith("_c")
    return preferCombined ? isComb : !isComb
  })
  const scoped = filtered.length > 0 ? filtered : entityRows
  const reportTypes = Array.from(
    new Set(scoped.map((r) => String(r.payloadJson.report_type ?? "")).filter(Boolean))
  )
  const primaryReportType =
    reportTypes.find((rt) => rt.startsWith("tff") || rt.startsWith("disagg")) ??
    reportTypes[0] ??
    ""
  const usable = primaryReportType
    ? scoped.filter((r) => String(r.payloadJson.report_type ?? "") === primaryReportType)
    : scoped
  const sampleRt = primaryReportType || String(usable[0]?.payloadJson.report_type ?? "")
  const financial = sampleRt.startsWith("tff")
  const legacy = sampleRt.startsWith("legacy")

  const byDate = new Map<string, WatchDomainRawRow[]>()
  for (const row of usable) {
    const list = byDate.get(row.recordTs) ?? []
    list.push(row)
    byDate.set(row.recordTs, list)
  }
  const sortedDates = Array.from(byDate.keys()).sort()
  const newestDate = sortedDates[sortedDates.length - 1] ?? ""

  const latestRows = byDate.get(newestDate) ?? []
  const anatomy: CotAnatomyRow[] = latestRows.map((r) => {
    const p = r.payloadJson
    const code = String(p.category ?? r.subKey).toLowerCase()
    const meta = COT_CATEGORY_META[code]
    const longV = typeof p.long === "number" ? p.long : 0
    const shortV = typeof p.short === "number" ? p.short : 0
    const spreadV = typeof p.spread === "number" ? p.spread : 0
    const oi = typeof p.open_interest_all === "number" ? p.open_interest_all : 0
    const dLong = typeof p.change_long === "number" ? p.change_long : null
    const dShort = typeof p.change_short === "number" ? p.change_short : null
    const net = longV - shortV
    return {
      code,
      category: meta?.label ?? code,
      glossary: meta?.glossary,
      bucket: meta?.bucket ?? "OTHER",
      meaning: isId ? meta?.meaningId ?? "" : meta?.meaningEn ?? "",
      long: longV,
      short: shortV,
      spread: spreadV,
      net,
      netPctOi: oi > 0 ? Number(((net / oi) * 100).toFixed(2)) : 0,
      changeNet: dLong !== null && dShort !== null ? dLong - dShort : null,
      oi,
      top4Long: typeof p.conc_top4_long === "number" ? p.conc_top4_long : null,
      top4Short: typeof p.conc_top4_short === "number" ? p.conc_top4_short : null,
      reportDate: r.recordTs
    }
  })

  const hist: CotHistoryPoint[] = sortedDates.slice(-104).map((dt) => {
    const rowsAt = byDate.get(dt) ?? []
    let oi = 0
    let specNet = 0
    let commNet = 0
    let amNet: number | null = null
    let levNet: number | null = null
    let mmNet: number | null = null
    let prodNet: number | null = null
    let swapNet: number | null = null
    for (const r of rowsAt) {
      const p = r.payloadJson
      const code = String(p.category ?? r.subKey).toLowerCase()
      const longV = typeof p.long === "number" ? p.long : 0
      const shortV = typeof p.short === "number" ? p.short : 0
      const net = longV - shortV
      if (typeof p.open_interest_all === "number" && p.open_interest_all > oi) {
        oi = p.open_interest_all
      }
      const meta = COT_CATEGORY_META[code]
      if (meta?.bucket === "SPEC") specNet += net
      if (meta?.bucket === "COMM") commNet += net
      if (code === "am") amNet = net
      if (code === "lev") levNet = net
      if (code === "mm") mmNet = net
      if (code === "prod") prodNet = net
      if (code === "swap") swapNet = net
    }
    const pct = (v: number | null) =>
      v !== null && oi > 0 ? Number(((v / oi) * 100).toFixed(2)) : null
    return {
      date: dt,
      oi,
      specNet,
      commNet,
      specPctOi: pct(specNet),
      commPctOi: pct(commNet),
      amPctOi: pct(amNet),
      levPctOi: pct(levNet),
      mmPctOi: pct(mmNet),
      prodPctOi: pct(prodNet),
      swapPctOi: pct(swapNet)
    }
  })

  const primarySpecSeries = hist.map((h) => (financial ? h.levPctOi : h.mmPctOi) ?? h.specPctOi)
  const secondarySeries = hist.map((h) => (financial ? h.amPctOi : legacy ? h.commPctOi : h.prodPctOi))
  const zSpec = rollingZ(primarySpecSeries, 52)
  const zSecond = rollingZ(secondarySeries, 52)
  const zRows: CotZScorePoint[] = hist.map((h, i) => ({
    date: h.date,
    specZ: zSpec[i],
    secondZ: zSecond[i]
  }))

  return {
    latestAnatomy: anatomy,
    historySeries: hist,
    zScoreSeries: zRows,
    isFinancial: financial,
    isLegacy: legacy,
    latestDate: newestDate
  }
}
