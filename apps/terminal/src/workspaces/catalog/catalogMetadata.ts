import type { WatchCatalogDomainItem, WatchCatalogSeriesItem } from "@/lib/api"
import { humanizeStatusToken } from "@/lib/format"
import type { PageId } from "@/lib/navigation"
import { getCuratedSeriesGuide } from "@/components/funnel/seriesEducation"

export type CategoryFilter =
  | "ALL"
  | "MACRO"
  | "LIQUIDITY"
  | "RISK"
  | "PRICE"
  | "ETF_PRICE"
  | "PLUMBING"
  | "FX_XCCY"
  | "CRYPTO_INST"
  | "COMMODITIES"
  | "DERIVATIVES"
  | "COT"
  | "SIGNAL"
  | "BREADTH"
  | "OTHER"

export const CATEGORY_TABS: readonly {
  readonly id: CategoryFilter
  readonly labelId: string
  readonly labelEn: string
}[] = [
  { id: "ALL", labelId: "Semua", labelEn: "All" },
  { id: "MACRO", labelId: "Makro", labelEn: "Macro" },
  { id: "LIQUIDITY", labelId: "Likuiditas", labelEn: "Liquidity" },
  { id: "PLUMBING", labelId: "Plumbing", labelEn: "Plumbing" },
  { id: "RISK", labelId: "Kredit & Risiko", labelEn: "Credit & Risk" },
  { id: "FX_XCCY", labelId: "Global & XCCY", labelEn: "Global & XCCY" },
  { id: "CRYPTO_INST", labelId: "Kripto Inst", labelEn: "Crypto Inst" },
  { id: "COMMODITIES", labelId: "Komoditas", labelEn: "Commodities" },
  { id: "DERIVATIVES", labelId: "Opsi CME", labelEn: "Derivatives" },
  { id: "COT", labelId: "COT 30", labelEn: "COT 30" },
  { id: "PRICE", labelId: "Harga Aset", labelEn: "Asset Prices" },
  { id: "ETF_PRICE", labelId: "Harga ETF", labelEn: "ETF Prices" },
  { id: "SIGNAL", labelId: "Sinyal PIT", labelEn: "PIT Signals" },
  { id: "BREADTH", labelId: "Breadth", labelEn: "Breadth" },
  { id: "OTHER", labelId: "Lainnya", labelEn: "Other" }
]

const KNOWN_NON_OTHER_CATEGORIES = new Set<CategoryFilter>([
  "MACRO",
  "LIQUIDITY",
  "RISK",
  "PRICE",
  "ETF_PRICE",
  "PLUMBING",
  "FX_XCCY",
  "CRYPTO_INST",
  "COMMODITIES",
  "DERIVATIVES",
  "COT",
  "SIGNAL",
  "BREADTH"
])

export function resolveCatalogItemCategory(
  item: Pick<WatchCatalogSeriesItem, "seriesId" | "block">,
  groupCategory: string
): CategoryFilter {
  const normGroup = groupCategory.trim().toUpperCase() as CategoryFilter
  if (KNOWN_NON_OTHER_CATEGORIES.has(normGroup)) return normGroup
  const blk = item.block.trim().toUpperCase()
  const sid = item.seriesId.trim().toUpperCase()
  if (
    blk === "H" ||
    blk === "COMMODITIES" ||
    sid.startsWith("LME:") ||
    sid.startsWith("COMEX:") ||
    sid.startsWith("EIA:")
  ) {
    return "COMMODITIES"
  }
  if (
    blk === "CRYPTO" ||
    blk === "CRYPTO_INST" ||
    sid === "CRYPTO_FNG" ||
    sid.startsWith("CRYPTO_FUND:") ||
    sid.startsWith("ONCHAIN:") ||
    sid.startsWith("DERIBIT:")
  ) {
    return "CRYPTO_INST"
  }
  return "OTHER"
}

export const BENCHMARK_OVERLAY_IDS = [
  "FRED:DFII10",
  "FRED:DTWEXBGS",
  "FRED:BAMLH0A0HYM2",
  "FRED:VIXCLS",
  "PRICE:XAUUSD",
  "PRICE:ES1",
  "PRICE:BTCUSD"
] as const

export const DOMAIN_TO_PAGE: Readonly<Record<string, PageId>> = {
  cot: "flow_cot",
  futures_flow: "flow_cme",
  etf_flows: "flow_etf",
  finra: "flow_equity",
  insider: "flow_equity",
  crypto_deriv: "flow_crypto",
  calendar: "events_calendar",
  news: "events_news",
  news_intel: "events_news",
  fx_cb_comms: "desk_global_fx",
  g7_cb_watch: "macro_rates",
  multi_country_esi: "macro_growth",
  soma: "liq_global",
  fiscal: "liq_fiscal",
  fedsurvey: "macro_growth",
  pd_positions: "desk_plumbing",
  fx_xccy: "desk_global_fx",
  crypto_options: "desk_crypto_inst",
  stablecoins: "desk_crypto_inst",
  crypto_onchain: "desk_crypto_inst",
  comex_stocks: "desk_commodities",
  eia_energy: "desk_commodities",
  cme_analytics: "desk_commodities",
  cds_corporate: "risk_credit",
  sector_rotation: "flow_equity",
  corporate_macro: "flow_equity",
  hyperliquid_perps: "desk_crypto_inst",
  crypto_fundamentals: "desk_crypto_inst",
  prediction_markets: "desk_global_fx",
  equity_alt: "flow_equity",
  comex_deliveries: "desk_commodities"
}

const HUMAN_DOMAIN_LABELS: Readonly<Record<string, { readonly id: string; readonly en: string }>> = {
  cot: { id: "Posisi CFTC COT", en: "CFTC COT Positioning" },
  futures_flow: { id: "CME Futures, VOI & Opsi", en: "CME Futures, VOI & Options" },
  etf_flows: { id: "Spot ETF & Cadangan Sovereign", en: "Spot ETF & Sovereign Reserves" },
  finra: { id: "FINRA Short Volume (Dark Pool)", en: "FINRA Short Volume (Dark Pool)" },
  crypto_deriv: { id: "Derivatif Kripto (OKX)", en: "Crypto Derivatives (OKX)" },
  insider: { id: "SEC Form 4 Insiders", en: "SEC Form 4 Insiders" },
  soma: { id: "NY Fed SOMA & Operasi Repo", en: "NY Fed SOMA & Repo Operations" },
  fiscal: { id: "Lelang Treasury & Fiskal AS", en: "US Treasury Auctions & Fiscal" },
  calendar: { id: "Kalender Ekonomi, FedWatch & Earnings", en: "Economic Calendar, FedWatch & Earnings" },
  fedsurvey: { id: "Survei Regional The Fed", en: "Regional Fed Surveys" },
  news: { id: "Radar Berita & Analisis Aset", en: "News Radar & Asset Intelligence" },
  news_intel: { id: "Radar Berita & Analisis Aset", en: "News Radar & Asset Intelligence" },
  pd_positions: { id: "Posisi & Fails Primary Dealer NY Fed", en: "NY Fed Primary Dealer Positions & Fails" },
  fx_xccy: { id: "Basis Cross-Currency FX (CME CIP)", en: "FX Cross-Currency Basis (CME CIP)" },
  crypto_options: { id: "Permukaan Opsi Kripto (Deribit)", en: "Crypto Options Surface (Deribit)" },
  stablecoins: { id: "Suplai & Peg Stablecoin (DefiLlama)", en: "Stablecoin Supply & Peg (DefiLlama)" },
  crypto_onchain: { id: "Metrik On-Chain Kripto (CoinMetrics)", en: "Crypto On-Chain Telemetry (CoinMetrics)" },
  comex_stocks: { id: "Stok Gudang Logam COMEX", en: "COMEX Metal Warehouse Stocks" },
  eia_energy: { id: "Inventori Energi Mingguan EIA", en: "EIA Weekly Energy Inventories" },
  cme_analytics: { id: "Analitik Opsi & Kurva CME", en: "CME Options & Curve Analytics" },
  cds_corporate: { id: "Agregat CDS Korporasi CFTC (IG/HY)", en: "CFTC Corporate CDS Aggregates (IG/HY)" },
  sector_rotation: { id: "Rotasi Sektor & Valuasi P/E", en: "Sector Rotation & Valuation P/E" },
  corporate_macro: { id: "Siklus Laba & Pendapatan Korporasi", en: "Corporate Earnings & Macro Cycle" },
  hyperliquid_perps: { id: "Funding Multi-Venue Perpetual (Hyperliquid)", en: "Multi-Venue Perpetual Funding (Hyperliquid)" },
  crypto_fundamentals: { id: "Fundamental On-Chain & DeFi Kripto", en: "Crypto On-Chain & DeFi Fundamentals" },
  prediction_markets: { id: "Peluang Pasar Prediksi (Kalshi / Polymarket)", en: "Prediction Market Odds (Kalshi / Polymarket)" },
  equity_alt: { id: "Margin Debt FINRA, Shiller CAPE & TSMC", en: "FINRA Margin Debt, Shiller CAPE & TSMC" },
  comex_deliveries: { id: "Notifikasi Pengiriman MTD Logam COMEX", en: "COMEX Metals MTD Delivery Notices" },
  fx_cb_comms: { id: "Komunikasi Bank Sentral G8 (RSS)", en: "G8 Central Bank Communications (RSS)" },
  g7_cb_watch: { id: "Kurva & Pricing Bank Sentral G8", en: "G8 Central Bank Curves & Pricing" },
  multi_country_esi: { id: "Indeks Kejutan Ekonomi 22 Negara (ESI)", en: "22-Country Economic Surprise Index (ESI)" }
}

export function getHumanDomainLabel(dom: WatchCatalogDomainItem, isId: boolean): string {
  const raw = (isId ? dom.labelId : dom.labelEn)?.trim() ?? ""
  const mapped = HUMAN_DOMAIN_LABELS[dom.domain.toLowerCase()]
  if (!raw || raw === dom.domain || /^[a-z0-9]+(?:_[a-z0-9]+)+$/.test(raw)) {
    if (mapped) return isId ? mapped.id : mapped.en
    return humanizeStatusToken(dom.domain)
  }
  return raw
}

export const CFTC_CONTRACT_LABELS: Readonly<Record<string, string>> = {
  "020601": "US 30Y Treasury Bond (ZB)",
  "020604": "Ultra Treasury Bond (UB)",
  "022651": "ULSD Heating Oil (HO)",
  "023651": "Henry Hub Natural Gas (NG)",
  "042601": "US 2Y Treasury Note (ZT)",
  "043602": "US 10Y Treasury Note (ZN)",
  "043607": "Ultra 10Y Treasury Note (TN)",
  "044601": "US 5Y Treasury Note (ZF)",
  "045601": "30-Day Fed Funds (ZQ)",
  "067651": "WTI Crude Oil (CL)",
  "06765T": "WTI Crude Financial (CL)",
  "075651": "Palladium (PA)",
  "076651": "Platinum (PL)",
  "084691": "Silver (SI)",
  "085691": "Copper COMEX Legacy (HG)",
  "085692": "Copper (HG)",
  "088691": "Gold (GC)",
  "090741": "Canadian Dollar (6C)",
  "092741": "Swiss Franc (6S)",
  "095741": "Mexican Peso (6M)",
  "096742": "British Pound (6B)",
  "097741": "Japanese Yen (6J)",
  "098662": "US Dollar Index (DX)",
  "099741": "Euro FX (6E)",
  "111659": "RBOB Gasoline (RB)",
  "112741": "New Zealand Dollar (6N)",
  "1170E1": "CBOE VIX Futures (VX)",
  "12460+": "Dow Jones E-mini (YM)",
  "124603": "Dow Jones E-mini (YM)",
  "133741": "Bitcoin CME (BTC)",
  "134741": "3M SOFR Futures (SR3)",
  "13874+": "S&P 500 E-mini (ES)",
  "13874A": "S&P 500 E-mini (ES)",
  "146021": "Ether CME (ETH)",
  "20974+": "Nasdaq-100 E-mini (NQ)",
  "209742": "Nasdaq-100 E-mini (NQ)",
  "232741": "Australian Dollar (6A)",
  "239742": "Russell 2000 E-mini (RTY)"
}

export function formatDomainEntityLabel(domain: string, entityKey: string): string {
  const clean = entityKey.trim()
  if (!clean) return "—"
  const hit = CFTC_CONTRACT_LABELS[clean]
  if (hit) return `${hit} · ${clean}`
  if (domain === "cot" || domain === "futures_flow") {
    const upper = clean.toUpperCase()
    const upperHit = CFTC_CONTRACT_LABELS[upper]
    if (upperHit) return `${upperHit} · ${clean}`
  }
  return clean
}

export function cleanSeriesDisplayName(raw: string): string {
  return raw
    .replace(
      /\s*\((?:[^)]*(?:FusionCharts|browser\s+UA|scraper|scrape|impersonat|curl_cffi|playwright|JSON;\s*browser)[^)]*)\)/gi,
      ""
    )
    .replace(/\s{2,}/g, " ")
    .trim()
}

const SERIES_WHY_IT_MATTERS: Readonly<Record<string, { readonly id: string; readonly en: string }>> = {
  "FRED:DFII10": {
    id: "Biaya modal riil 10Y; naik menekan emas & growth, turun menopang reli.",
    en: "10Y real cost of capital; rising TIPS pressures gold & growth, falling TIPS supports rallies."
  },
  "FRED:DTWEXBGS": {
    id: "Kekuatan dolar AS luas; dolar menguat memperketat likuiditas global & komoditas.",
    en: "Broad US dollar strength; a firmer dollar tightens global liquidity & commodities."
  },
  "FRED:WALCL": {
    id: "Total aset neraca The Fed; ekspansi menambah cadangan bank, QT menyusutkan.",
    en: "Fed total balance sheet; expansion injects reserves while QT drains liquidity."
  },
  "FRED:BAMLH0A0HYM2": {
    id: "Premi risiko kredit obligasi sampah; melebar cepat menandai stres risk-off.",
    en: "High-yield corporate credit spread; rapid widening flags systemic risk-off stress."
  },
  "FRED:VIXCLS": {
    id: "Volatilitas tersirat S&P 500 30 hari; lonjakan menandai lindung nilai panik.",
    en: "30-day S&P 500 implied volatility; spikes signal defensive hedging and risk reduction."
  },
  "FRED:DGS2": {
    id: "Jangkar ekspektasi suku bunga FOMC jangka pendek; sensitif ke kejutan inflasi.",
    en: "Anchor for near-term FOMC policy expectations; reacts first to inflation surprises."
  },
  "FRED:DGS10": {
    id: "Patokan suku bunga bebas risiko global untuk valuasi saham, kredit & properti.",
    en: "Global risk-free benchmark yield driving equity, credit, and duration valuations."
  },
  "FRED:T10Y3M": {
    id: "Kemiringan kurva perbankan; inversi berkepanjangan menandai kebijakan ketat.",
    en: "Banking yield curve slope; sustained inversion signals restrictive policy drag."
  },
  "FRED:T10YIE": {
    id: "Ekspektasi inflasi pasar 10 tahun dari selisih obligasi nominal dan TIPS.",
    en: "Market-implied 10Y inflation expectation derived from nominal minus TIPS yields."
  },
  "FRED:PCEPILFE": {
    id: "Tolok ukur inflasi inti resmi The Fed untuk menentukan arah suku bunga.",
    en: "The Fed's official core inflation gauge guiding policy rate decisions."
  },
  "FRED:CPIAUCSL": {
    id: "Inflasi konsumen utama AS; pemicu volatilitas harian terbesar pada DXY & yield.",
    en: "Headline US consumer inflation; primary catalyst for intraday yield & DXY swings."
  },
  "FRED:ICSA": {
    id: "Klaim pengangguran mingguan; sensor dini tercepat pelemahan pasar tenaga kerja.",
    en: "Weekly initial jobless claims; fastest early-warning sensor for labor cooling."
  },
  "FRED:SAHMREALTIME": {
    id: "Indikator resesi real-time; ≥ 0,50 pp secara historis menandai awal resesi AS.",
    en: "Real-time recession trigger; readings ≥ 0.50 pp historically signal US recessions."
  },
  "FRED:CFNAIMA3": {
    id: "Komposit 85 indikator aktivitas ekonomi AS; di bawah −0,7 menandai kontraksi.",
    en: "85-indicator US activity composite; readings below −0.7 signal contraction."
  },
  "FRED:SOFR": {
    id: "Biaya pinjaman repo overnight berjaminan Treasury; naik di atas IORB menandai ketat.",
    en: "Overnight Treasury repo funding rate; trading above IORB signals reserve tightness."
  },
  "NYFED:ACMTP10": {
    id: "Kompensasi risiko durasi 10Y; lonjakan mencerminkan kekhawatiran pasokan fiskal.",
    en: "10Y duration risk premium; spikes reflect fiscal supply or inflation uncertainty."
  },
  "YAHOO:MOVE": {
    id: "Indeks volatilitas obligasi Treasury; lonjakan sering mendahului guncangan ekuitas.",
    en: "Treasury bond implied volatility; surges often precede equity and credit stress."
  },
  "GEO:GPRD": {
    id: "Indeks risiko geopolitik harian; lonjakan memicu bid safe-haven emas & dolar.",
    en: "Daily geopolitical risk index; spikes trigger safe-haven bids in gold and USD."
  }
}

export function getSeriesSummary(item: WatchCatalogSeriesItem, isId: boolean): string {
  const curated = getCuratedSeriesGuide(item.seriesId)
  if (curated) return isId ? curated.explainsId : curated.explainsEn
  const exact = SERIES_WHY_IT_MATTERS[item.seriesId]
  if (exact) return isId ? exact.id : exact.en
  if (item.seriesId.startsWith("PRICE:")) {
    return isId
      ? "Harga penutupan EOD untuk pelacakan tren, beta makro, dan rotasi lintas aset."
      : "Daily EOD price series for trend tracking, macro beta, and cross-asset rotation."
  }
  if (item.seriesId.startsWith("BREADTH:")) {
    return isId
      ? "Mengukur luas partisipasi kenaikan saham di luar indeks utama berbobot kapitalisasi."
      : "Measures market participation breadth beyond cap-weighted mega-cap leaders."
  }
  const blk = item.block.toUpperCase()
  if (blk.includes("A")) {
    return isId
      ? "Sinyal arah kebijakan bank sentral, suku bunga pendek, dan repricing FOMC."
      : "Tracks central-bank policy stance, front-end rates, and FOMC repricing."
  }
  if (blk.includes("B")) {
    return isId
      ? "Mengukur suku bunga riil dan term premium sebagai jangkar valuasi aset."
      : "Measures real yields and term premia anchoring long-duration asset valuations."
  }
  if (blk.includes("C")) {
    return isId
      ? "Memantau tekanan harga, ekspektasi inflasi, dan rantai pasok komoditas."
      : "Monitors price persistence, inflation expectations, and commodity supply pressure."
  }
  if (blk.includes("D")) {
    return isId
      ? "Sensor momentum pertumbuhan ekonomi riil, konsumsi, dan pasar tenaga kerja."
      : "Gauges real economic growth momentum, output, and labor market resilience."
  }
  if (blk.includes("E")) {
    return isId
      ? "Melacak ketersediaan likuiditas dolar, neraca bank sentral, dan pasar repo."
      : "Tracks dollar liquidity, central-bank balance sheets, and money-market plumbing."
  }
  if (blk.includes("F")) {
    return isId
      ? "Indikator stres kredit, volatilitas tersirat, dan selera risiko pasar."
      : "Captures credit stress, implied volatility, and cross-asset risk appetite."
  }
  return isId
    ? `Seri ${item.freq} dari ${item.primarySource} untuk pemantauan makro dan konfirmasi lintas aset.`
    : `${item.freq} series from ${item.primarySource} for macro monitoring and cross-asset confirmation.`
}
