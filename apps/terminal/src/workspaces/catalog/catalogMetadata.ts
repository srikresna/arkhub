import type { WatchCatalogSeriesItem } from "@/lib/api"
import type { PageId } from "@/lib/navigation"
import { getCuratedSeriesGuide } from "@/components/funnel/seriesEducation"

export type CategoryFilter =
  | "ALL"
  | "MACRO"
  | "LIQUIDITY"
  | "RISK"
  | "PRICE"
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
  { id: "SIGNAL", labelId: "Sinyal PIT", labelEn: "PIT Signals" },
  { id: "BREADTH", labelId: "Breadth", labelEn: "Breadth" },
  { id: "OTHER", labelId: "Lainnya", labelEn: "Other" }
]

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
  corporate_macro: "flow_equity"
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
