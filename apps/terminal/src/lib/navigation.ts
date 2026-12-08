export type PageId =
  | "overview"
  | "macro_compass"
  | "catalog"
  | "macro_rates"
  | "macro_curve"
  | "macro_inflation"
  | "macro_growth"
  | "liq_global"
  | "liq_plumbing"
  | "liq_fiscal"
  | "risk_credit"
  | "risk_vol"
  | "flow_cot"
  | "flow_cme"
  | "flow_etf"
  | "flow_equity"
  | "flow_crypto"
  | "flow_divergence"
  | "events_calendar"
  | "events_news"
  | "asset_deepdive"
  | "desk_plumbing"
  | "desk_global_fx"
  | "desk_crypto_inst"
  | "desk_commodities"
  | "quant_analogues"
  | "quant_matrix"
  | "quant_seasonality"
  | "quant_events_audit"
  | "quant_formula_api"

export type WorkspaceId = "IMPACT" | "MACRO" | "FLOW" | "INTEL" | "RESEARCH" | "AUDIT"

export type NavGroupId =
  | "overview_group"
  | "macro_group"
  | "liquidity_group"
  | "risk_group"
  | "flows_group"
  | "events_group"
  | "assets_group"
  | "desks_group"
  | "quant_group"

export interface NavLeafItem {
  readonly id: PageId
  readonly groupId: NavGroupId
  readonly labelId: string
  readonly labelEn: string
  readonly subtitleId: string
  readonly subtitleEn: string
  readonly wikiSlug: string
  readonly badge?: string
}

export interface NavGroup {
  readonly id: NavGroupId
  readonly labelId: string
  readonly labelEn: string
  readonly items: readonly NavLeafItem[]
}

export const RESEARCH_WIKI_BASE = "https://research.srikresna.tech"

export function buildWikiUrl(slug?: string, locale: "id" | "en" = "en"): string {
  const prefix = locale === "id" ? "/id" : ""
  if (!slug || slug === "/") return `${RESEARCH_WIKI_BASE}${prefix}/`
  const clean = slug.startsWith("/") ? slug : `/${slug}`
  return `${RESEARCH_WIKI_BASE}${prefix}${clean}`
}

export function buildHubUrl(path = "/app"): string {
  const configured = import.meta.env.VITE_HUB_URL?.trim()
  const base =
    configured ||
    (typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
      ? `http://${window.location.hostname}:5173`
      : "https://ark.srikresna.tech")
  const normalizedBase = base.replace(/\/+$/, "")
  const normalizedPath = path.startsWith("/") ? path : `/${path}`
  return `${normalizedBase}${normalizedPath}`
}

export const NAV_GROUPS: readonly NavGroup[] = [
  {
    id: "overview_group",
    labelId: "Gambaran Besar",
    labelEn: "Big Picture",
    items: [
      {
        id: "overview",
        groupId: "overview_group",
        labelId: "Overview Hari Ini",
        labelEn: "Today's Overview",
        subtitleId: "Ringkasan makro 20 detik, peta 39 aset & agenda WIB",
        subtitleEn: "20-second macro snapshot, 39-asset map & WIB schedule",
        wikiSlug: "/start-here/glass-box/"
      },
      {
        id: "macro_compass",
        groupId: "overview_group",
        labelId: "Kompas Rezim & Dalio",
        labelEn: "Regime Compass & Dalio",
        subtitleId: "Skor 6-Pilar A–F, kuadran Dalio & audit identitas",
        subtitleEn: "6-Pillar A–F regime score, Dalio quadrant & identity checks",
        wikiSlug: "/models/master-compass/"
      },
      {
        id: "catalog",
        groupId: "overview_group",
        labelId: "Katalog Data",
        labelEn: "Data Catalog",
        subtitleId: "Eksplorasi seluruh seri makro & aset dengan grafik penuh",
        subtitleEn: "Explore all macro & asset series with interactive charts",
        wikiSlug: "/governance/data-catalog/",
        badge: "900+"
      }
    ]
  },
  {
    id: "macro_group",
    labelId: "Ekonomi Makro",
    labelEn: "Macro Economy",
    items: [
      {
        id: "macro_rates",
        groupId: "macro_group",
        labelId: "Suku Bunga & Bank Sentral",
        labelEn: "Policy Rates & Central Banks",
        subtitleId: "CME FedWatch, suku bunga G4, Dot Plot & spread 2Y global",
        subtitleEn: "CME FedWatch, G4 policy rates, Dot Plot & global 2Y spreads",
        wikiSlug: "/start-here/explained/01-block-a-policy-rates-dollar/"
      },
      {
        id: "macro_curve",
        groupId: "macro_group",
        labelId: "Kurva Obligasi & Term Premium",
        labelEn: "Yield Curve & Term Premium",
        subtitleId: "Kurva Treasury nominal, TIPS Real Yield, ACM & R-Star",
        subtitleEn: "Nominal Treasury curve, TIPS real yields, ACM & R-Star",
        wikiSlug: "/start-here/explained/02-block-b-real-yield/"
      },
      {
        id: "macro_inflation",
        groupId: "macro_group",
        labelId: "Inflasi & Komoditas",
        labelEn: "Inflation & Commodities",
        subtitleId: "Core PCE, CPI, Sticky/Flexible, GSCPI & Copper/Gold",
        subtitleEn: "Core PCE, CPI, Sticky/Flexible, GSCPI & Copper/Gold",
        wikiSlug: "/start-here/explained/03-block-c-inflation/"
      },
      {
        id: "macro_growth",
        groupId: "macro_group",
        labelId: "Pertumbuhan & Tenaga Kerja",
        labelEn: "Growth & Labor",
        subtitleId: "CFNAI, Sahm Rule, klaim ICSA/CCSA, U3/U6 & triangulasi resesi",
        subtitleEn: "CFNAI, Sahm Rule, ICSA/CCSA claims, U3/U6 & recession gauge",
        wikiSlug: "/start-here/explained/04-block-d-growth/"
      }
    ]
  },
  {
    id: "liquidity_group",
    labelId: "Likuiditas & Fiskal",
    labelEn: "Liquidity & Fiscal",
    items: [
      {
        id: "liq_global",
        groupId: "liquidity_group",
        labelId: "Likuiditas Global (Fed/ECB/BoJ)",
        labelEn: "Global Liquidity (Fed/ECB/BoJ)",
        subtitleId: "Fed Net Liquidity (WALCL−TGA−RRP), neraca G3 & portofolio SOMA",
        subtitleEn: "Fed Net Liquidity (WALCL−TGA−RRP), G3 balance sheets & SOMA",
        wikiSlug: "/start-here/explained/05-block-e-liquidity-fiscal/"
      },
      {
        id: "liq_plumbing",
        groupId: "liquidity_group",
        labelId: "Pasar Uang & Repo Plumbing",
        labelEn: "Money Market & Repo Plumbing",
        subtitleId: "SOFR−IORB, dispersi P1–P99, SRF, ANFCI & offshore XCCY basis",
        subtitleEn: "SOFR−IORB, P1–P99 dispersion, SRF, ANFCI & offshore XCCY basis",
        wikiSlug: "/glossary/ofr_dvp_repo/"
      },
      {
        id: "liq_fiscal",
        groupId: "liquidity_group",
        labelId: "Fiskal & Lelang Treasury",
        labelEn: "Fiscal & Treasury Auctions",
        subtitleId: "Bid-to-cover lelang Treasury, beban bunga & dealer inventory",
        subtitleEn: "Treasury auction bid-to-cover, interest burden & dealer inventory",
        wikiSlug: "/start-here/explained/05-block-e-liquidity-fiscal/"
      }
    ]
  },
  {
    id: "risk_group",
    labelId: "Kredit & Risiko",
    labelEn: "Credit & Risk",
    items: [
      {
        id: "risk_credit",
        groupId: "risk_group",
        labelId: "Pasar Kredit & Perbankan",
        labelEn: "Credit & Banking Stress",
        subtitleId: "HY/IG OAS, NY Fed CMDI, EBP, FCI-G & tunggakan rumah tangga",
        subtitleEn: "HY/IG OAS, NY Fed CMDI, EBP, FCI-G & household delinquency",
        wikiSlug: "/start-here/explained/06-block-f-stress-vol-sentiment/"
      },
      {
        id: "risk_vol",
        groupId: "risk_group",
        labelId: "Volatilitas & Geopolitik",
        labelEn: "Volatility & Geopolitics",
        subtitleId: "VIX Term Structure, MOVE, SKEW, GVZ/OVX, Dollar Smile & GPR",
        subtitleEn: "VIX Term Structure, MOVE, SKEW, GVZ/OVX, Dollar Smile & GPR",
        wikiSlug: "/start-here/explained/06-block-f-stress-vol-sentiment/"
      }
    ]
  },
  {
    id: "flows_group",
    labelId: "Arus Uang Institusi",
    labelEn: "Institutional Flows",
    items: [
      {
        id: "flow_cot",
        groupId: "flows_group",
        labelId: "CFTC COT Positioning",
        labelEn: "CFTC COT Positioning",
        subtitleId: "Posisi bersih Leveraged Funds, Asset Manager & crowding Z-52W",
        subtitleEn: "Leveraged Funds, Asset Manager net positioning & 52W crowding",
        wikiSlug: "/start-here/explained/07-block-g-positioning-cot/"
      },
      {
        id: "flow_cme",
        groupId: "flows_group",
        labelId: "CME Futures & Opsi (CVOL/PCR)",
        labelEn: "CME Futures & Options (CVOL/PCR)",
        subtitleId: "Peta 4-kuadran Harga×OI, dinding Call/Put & permukaan CVOL",
        subtitleEn: "4-quadrant Price×OI map, Call/Put OI walls & CVOL surface",
        wikiSlug: "/start-here/explained/08-block-h-flows/"
      },
      {
        id: "flow_etf",
        groupId: "flows_group",
        labelId: "Spot ETF & Cadangan Sovereign",
        labelEn: "Spot ETF & Sovereign Reserves",
        subtitleId: "Arus ETF BTC/ETH/Gold & cadangan fisik TIC/PBoC/LBMA/LME",
        subtitleEn: "BTC/ETH/Gold spot ETF flows & TIC/PBoC/LBMA/LME physical reserves",
        wikiSlug: "/start-here/explained/08-block-h-flows/"
      },
      {
        id: "flow_equity",
        groupId: "flows_group",
        labelId: "Ekuitas & Dark Pool",
        labelEn: "Equity & Dark Pool",
        subtitleId: "Keluasan pasar saham, FINRA short volume harian & SEC Form 4 cluster buying",
        subtitleEn: "Equity market breadth, FINRA daily short volume rollup & SEC Form 4 cluster buying",
        wikiSlug: "/start-here/explained/08-block-h-flows/"
      },
      {
        id: "flow_crypto",
        groupId: "flows_group",
        labelId: "Derivatif Kripto (OKX)",
        labelEn: "Crypto Derivatives (OKX)",
        subtitleId: "Funding rate, perpetual basis, OI, likuidasi paksa & CVD",
        subtitleEn: "Funding rates, perp basis, OI, forced liquidations & CVD",
        wikiSlug: "/start-here/explained/08-block-h-flows/"
      },
      {
        id: "flow_divergence",
        groupId: "flows_group",
        labelId: "Institusi vs Ritel",
        labelEn: "Institutional vs Retail",
        subtitleId: "Divergensi posisi institusi vs crowding spekulan & sinyal contrarian",
        subtitleEn: "Institutional vs speculator crowding divergence & contrarian setups",
        wikiSlug: "/quant/seasonality-gli-divergence/",
        badge: "NEW"
      }
    ]
  },
  {
    id: "events_group",
    labelId: "Kalender & Berita",
    labelEn: "Calendar & News",
    items: [
      {
        id: "events_calendar",
        groupId: "events_group",
        labelId: "Kalender Ekonomi & ESI",
        labelEn: "Economic Calendar & ESI",
        subtitleId: "Jadwal rilis WIB, kejutan aktual vs konsensus & earnings mega-cap",
        subtitleEn: "WIB release schedule, actual vs consensus surprises & earnings",
        wikiSlug: "/start-here/explained/09-block-i-calendar-surprise/"
      },
      {
        id: "events_news",
        groupId: "events_group",
        labelId: "Arus Berita & The Fed",
        labelEn: "News Feed & Fed Comms",
        subtitleId: "Berita makro 1-baris, sentimen per aset & nada komunikasi The Fed",
        subtitleEn: "1-line scannable macro news, asset stances & Fed communications",
        wikiSlug: "/start-here/explained/09-block-i-calendar-surprise/"
      }
    ]
  },
  {
    id: "assets_group",
    labelId: "Aset & Instrumen",
    labelEn: "Assets & Markets",
    items: [
      {
        id: "asset_deepdive",
        groupId: "assets_group",
        labelId: "Analisis 39 Aset",
        labelEn: "39-Asset Deep Dive",
        subtitleId: "Harga EOD + overlay makro, Shapley R², 1–5D bias & 28 pasangan FX G8",
        subtitleEn: "EOD price + macro overlays, Shapley R², 1–5D bias & 28 G8 FX pairs",
        wikiSlug: "/models/impact-matrix/"
      }
    ]
  },
  {
    id: "desks_group",
    labelId: "Meja Institusi",
    labelEn: "Institutional Desks",
    items: [
      {
        id: "desk_plumbing",
        groupId: "desks_group",
        labelId: "Treasury & Basis-Trade",
        labelEn: "Treasury & Basis-Trade",
        subtitleId: "OFR Repo trio, Primary Dealer FR 2004, VVIX/COR1M, lelang & COT Rates",
        subtitleEn: "OFR Repo trio, Primary Dealer FR 2004, VVIX/COR1M, auctions & Rates COT",
        wikiSlug: "/desks/treasury-plumbing/",
        badge: "DESK"
      },
      {
        id: "desk_global_fx",
        groupId: "desks_group",
        labelId: "G8 FX, Bank Sentral & Sovereign",
        labelEn: "G8 FX, Central Banks & Sovereign",
        subtitleId: "Skor 8 CB, heatmap 8×8, 7-pair XCCY, SNB/MoF, ToT & arus sovereign",
        subtitleEn: "8-CB scorecard, 8×8 heatmap, 7-pair XCCY, SNB/MoF, ToT & sovereign flows",
        wikiSlug: "/desks/g8-fx-central-banks/",
        badge: "DESK"
      },
      {
        id: "desk_crypto_inst",
        groupId: "desks_group",
        labelId: "Institusi Kripto",
        labelEn: "Crypto Institutional",
        subtitleId: "Deribit DVOL/VRP/RR25, Fiat vs USDe stablecoin, MVRV on-chain & COT",
        subtitleEn: "Deribit DVOL/VRP/RR25, Fiat vs USDe stablecoins, on-chain MVRV & COT",
        wikiSlug: "/desks/crypto-institutional/",
        badge: "DESK"
      },
      {
        id: "desk_commodities",
        groupId: "desks_group",
        labelId: "Komoditas Fisik & Kurva",
        labelEn: "Commodities & Curves",
        subtitleId: "Gudang COMEX, CME RNSK & Basis-Mom, EIA 5Y musiman & COT Logam/Energi",
        subtitleEn: "COMEX vaults, CME RNSK & Basis-Mom, EIA 5Y seasonal & Metals/Energy COT",
        wikiSlug: "/desks/physical-commodities/",
        badge: "DESK"
      }
    ]
  },
  {
    id: "quant_group",
    labelId: "Meja Riset Institusi",
    labelEn: "Institutional Quant Workbench",
    items: [
      {
        id: "quant_analogues",
        groupId: "quant_group",
        labelId: "Analog Rezim & Histori",
        labelEn: "Regime Analogues & History",
        subtitleId: "Histori sinyal 6-pilar, tren Shapley R² & pencari analog 1973–2026",
        subtitleEn: "Historical signal overlays, rolling Shapley R² & 1973–2026 analogue finder",
        wikiSlug: "/quant/analogues-pit/"
      },
      {
        id: "quant_matrix",
        groupId: "quant_group",
        labelId: "Matriks Lintas Aset & Portofolio",
        labelEn: "Cross-Asset Matrix & Portfolio Lab",
        subtitleId: "Peta korelasi lintas aset, beta makro, risiko sistemik, spillover & stress test",
        subtitleEn: "Cross-asset correlation matrix, macro betas, systemic gauges, spillover & stress lab",
        wikiSlug: "/quant/cross-asset-systemic/"
      },
      {
        id: "quant_seasonality",
        groupId: "quant_group",
        labelId: "Musiman 10–30 Tahun",
        labelEn: "Market Seasonality",
        subtitleId: "Heatmap bulanan lintas aset, kinerja kuartalan & jalur YTD vs musiman",
        subtitleEn: "Cross-asset monthly heatmap, quarterly stats & YTD vs seasonal path",
        wikiSlug: "/quant/seasonality-gli-divergence/",
        badge: "10–30Y"
      },
      {
        id: "quant_events_audit",
        groupId: "quant_group",
        labelId: "Studi Event & Audit Sinyal",
        labelEn: "Event Studies & Live Signal Audit",
        subtitleId: "Reaksi CPI/NFP/PCE/FOMC/Lelang, dekomposisi JK & audit IC/Sharpe live",
        subtitleEn: "Macro surprise event studies, FOMC JK shocks & live walk-forward audit",
        wikiSlug: "/quant/events-audit-stress/"
      },
      {
        id: "quant_formula_api",
        groupId: "quant_group",
        labelId: "Formula, Revisi & Quant API",
        labelEn: "Formula Builder, Revisions & Quant API",
        subtitleId: "Pembuat spread makro kustom, revisi data ALFRED & akses Quant API / Parquet",
        subtitleEn: "Custom spread formula builder, ALFRED revisions & Quant API / Parquet export",
        wikiSlug: "/quant/formula-api-alerts/",
        badge: "PRO"
      }
    ]
  }
]

export const ALL_NAV_ITEMS: readonly NavLeafItem[] = NAV_GROUPS.flatMap((g) => g.items)

export const BEGINNER_CORE_PAGE_IDS: readonly PageId[] = [
  "overview",
  "asset_deepdive",
  "macro_compass",
  "events_calendar",
  "events_news"
]

const BEGINNER_CORE_PAGE_SET: ReadonlySet<PageId> = new Set(BEGINNER_CORE_PAGE_IDS)

export function isPageVisibleInUiMode(pageId: PageId, uiMode: "beginner" | "quant"): boolean {
  if (uiMode === "quant") return true
  return BEGINNER_CORE_PAGE_SET.has(pageId)
}

export function getVisibleNavItems(uiMode: "beginner" | "quant"): readonly NavLeafItem[] {
  if (uiMode === "quant") return ALL_NAV_ITEMS
  return ALL_NAV_ITEMS.filter((item) => BEGINNER_CORE_PAGE_SET.has(item.id))
}

export function findNavItem(page: PageId): NavLeafItem {
  return ALL_NAV_ITEMS.find((i) => i.id === page) ?? ALL_NAV_ITEMS[0]
}

export function findNavGroup(page: PageId): NavGroup {
  const item = findNavItem(page)
  return NAV_GROUPS.find((g) => g.id === item.groupId) ?? NAV_GROUPS[0]
}

export const LEGACY_PAGE_ALIASES: Readonly<Record<string, PageId>> = {
  macro_liquidity: "liq_global",
  macro_credit: "risk_credit",
  flow_futures: "flow_cme",
  impact: "asset_deepdive",
  intel: "events_calendar",
  quant_formula: "quant_formula_api"
}

export function legacyWorkspaceToPage(ws: WorkspaceId): PageId {
  if (ws === "IMPACT") return "asset_deepdive"
  if (ws === "MACRO") return "macro_compass"
  if (ws === "FLOW") return "flow_cot"
  if (ws === "INTEL") return "events_calendar"
  return "overview"
}

export const ASSET_GROUPS_ORDER: readonly {
  readonly group: "INDICES" | "CRYPTO" | "METALS" | "ENERGY" | "FX" | "FX_CROSS"
  readonly labelId: string
  readonly labelEn: string
  readonly symbols: readonly string[]
}[] = [
  { group: "INDICES", labelId: "Indeks AS (3)", labelEn: "US Indices (3)", symbols: ["ES1", "NQ1", "YM1"] },
  { group: "CRYPTO", labelId: "Kripto (2)", labelEn: "Crypto (2)", symbols: ["BTCUSD", "ETHUSD"] },
  { group: "METALS", labelId: "Logam (3)", labelEn: "Metals (3)", symbols: ["XAUUSD", "XAGUSD", "HG1"] },
  { group: "ENERGY", labelId: "Energi (2)", labelEn: "Energy (2)", symbols: ["CL1", "BZ1"] },
  {
    group: "FX",
    labelId: "FX Majors (8)",
    labelEn: "FX Majors (8)",
    symbols: ["DXY", "EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD", "USDCHF", "NZDUSD"]
  },
  {
    group: "FX_CROSS",
    labelId: "FX Crosses (21)",
    labelEn: "FX Crosses (21)",
    symbols: [
      "EURGBP",
      "EURJPY",
      "EURAUD",
      "EURCAD",
      "EURCHF",
      "EURNZD",
      "GBPJPY",
      "GBPAUD",
      "GBPCAD",
      "GBPCHF",
      "GBPNZD",
      "AUDJPY",
      "AUDCAD",
      "AUDCHF",
      "AUDNZD",
      "NZDJPY",
      "NZDCAD",
      "NZDCHF",
      "CADJPY",
      "CADCHF",
      "CHFJPY"
    ]
  }
]
