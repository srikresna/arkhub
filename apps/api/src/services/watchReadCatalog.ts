import { Effect } from "effect"
import { asc, eq, sql } from "drizzle-orm"
import {
  DbService,
  watchSeriesMeta,
  watchSnapshots,
  watchSyncState
} from "@phark/db"
import { createSingleFlightTtlCache, extractSqlRows } from "./watchSql"
import {
  toFiniteNumber,
  WATCH_READ_CACHE_TTL_MS,
  type WatchCatalogAssetItem,
  type WatchCatalogDomainSummary,
  type WatchCatalogGroup,
  type WatchCatalogResponse,
  type WatchCatalogSeriesItem
} from "./watchReadHelpers"

const CATALOG_BLOCK_META: Readonly<
  Record<
    string,
    {
      readonly order: number
      readonly labelId: string
      readonly labelEn: string
      readonly category: WatchCatalogGroup["category"]
    }
  >
> = {
  A: {
    order: 1,
    labelId: "Pilar A · Suku Bunga & Bank Sentral",
    labelEn: "Pillar A · Policy Rates & Central Banks",
    category: "MACRO"
  },
  B: {
    order: 2,
    labelId: "Pilar B · Kurva Obligasi & Term Premium",
    labelEn: "Pillar B · Yield Curve & Term Premium",
    category: "MACRO"
  },
  C: {
    order: 3,
    labelId: "Pilar C · Inflasi & Komoditas",
    labelEn: "Pillar C · Inflation & Commodities",
    category: "MACRO"
  },
  D: {
    order: 4,
    labelId: "Pilar D · Pertumbuhan & Tenaga Kerja",
    labelEn: "Pillar D · Growth & Labor",
    category: "MACRO"
  },
  E: {
    order: 5,
    labelId: "Pilar E · Likuiditas, Repo & Fiskal",
    labelEn: "Pillar E · Liquidity, Repo & Fiscal",
    category: "LIQUIDITY"
  },
  F: {
    order: 6,
    labelId: "Pilar F · Kredit, Volatilitas & Geopolitik",
    labelEn: "Pillar F · Credit, Volatility & Geopolitics",
    category: "RISK"
  },
  PRICE: {
    order: 7,
    labelId: "Harga EOD 39+ Aset Utama & FX G8",
    labelEn: "39+ Asset EOD Prices",
    category: "PRICE"
  },
  BREADTH: {
    order: 8,
    labelId: "Breadth Ekuitas S&P 500 & NDX 100",
    labelEn: "S&P 500 & NDX 100 Equity Breadth",
    category: "BREADTH"
  },
  PLUMBING: {
    order: 9,
    labelId: "Plumbing Treasury & Primary Dealer",
    labelEn: "Treasury Plumbing & Primary Dealers",
    category: "PLUMBING"
  },
  FX_XCCY: {
    order: 10,
    labelId: "Basis Cross-Currency FX (CIP)",
    labelEn: "FX Cross-Currency Basis (CIP)",
    category: "FX_XCCY"
  },
  CRYPTO_INST: {
    order: 11,
    labelId: "Kripto Institusional (Deribit, Stablecoin & On-Chain)",
    labelEn: "Institutional Crypto (Deribit, Stablecoins & On-Chain)",
    category: "CRYPTO_INST"
  },
  COMMODITIES: {
    order: 12,
    labelId: "Komoditas Fisik (Stok COMEX & EIA Energi)",
    labelEn: "Physical Commodities (COMEX Stocks & EIA Energy)",
    category: "COMMODITIES"
  },
  DERIVATIVES: {
    order: 13,
    labelId: "Analitik Derivatif CME (RNSK, Skew & Basis-Mom)",
    labelEn: "CME Derivatives Analytics (RNSK, Skew & Basis-Mom)",
    category: "DERIVATIVES"
  },
  COT: {
    order: 14,
    labelId: "Posisi CFTC COT (30 Kontrak Aktif)",
    labelEn: "CFTC COT Positioning (30 Active Contracts)",
    category: "COT"
  },
  ETF_PRICE: {
    order: 15,
    labelId: "Harga ETF Makro, Sektor & Kripto",
    labelEn: "Macro, Sector & Crypto ETF Prices",
    category: "ETF_PRICE"
  },
  SIGNAL: {
    order: 16,
    labelId: "Sinyal Komposit & Skor Rezim",
    labelEn: "Composite Signals & Regime Scores",
    category: "SIGNAL"
  },
  EQUITY_ALT: {
    order: 17,
    labelId: "Struktur Ekuitas Alternatif (FINRA, Shiller, TSMC)",
    labelEn: "Alternative Equity Structure (FINRA, Shiller, TSMC)",
    category: "BREADTH"
  },
  PREDICTION_MARKETS: {
    order: 18,
    labelId: "Pasar Prediksi Makro (Kalshi & Polymarket)",
    labelEn: "Macro Prediction Markets (Kalshi & Polymarket)",
    category: "MACRO"
  },
  DIY_SIGNALS: {
    order: 19,
    labelId: "Sinyal DIY Institusional (DIX, Blackout, Basis, Lease)",
    labelEn: "Institutional DIY Signals (DIX, Blackout, Basis, Lease)",
    category: "SIGNAL"
  }
}

const CATALOG_DOMAIN_META: Readonly<
  Record<
    string,
    {
      readonly order: number
      readonly labelId: string
      readonly labelEn: string
      readonly category: WatchCatalogDomainSummary["category"]
    }
  >
> = {
  cot: {
    order: 1,
    labelId: "CFTC COT Positioning",
    labelEn: "CFTC COT Positioning",
    category: "FLOW"
  },
  futures_flow: {
    order: 2,
    labelId: "CME Futures, VOI & Opsi",
    labelEn: "CME Futures, VOI & Options",
    category: "FLOW"
  },
  etf_flows: {
    order: 3,
    labelId: "Spot ETF & Cadangan Sovereign",
    labelEn: "Spot ETF & Sovereign Reserves",
    category: "FLOW"
  },
  finra: {
    order: 4,
    labelId: "FINRA Short Volume (Dark Pool)",
    labelEn: "FINRA Short Volume (Dark Pool)",
    category: "FLOW"
  },
  crypto_deriv: {
    order: 5,
    labelId: "Derivatif Kripto (OKX)",
    labelEn: "Crypto Derivatives (OKX)",
    category: "FLOW"
  },
  insider: {
    order: 6,
    labelId: "SEC Form 4 Insiders",
    labelEn: "SEC Form 4 Insiders",
    category: "FLOW"
  },
  soma: {
    order: 7,
    labelId: "NY Fed SOMA & Operasi Repo",
    labelEn: "NY Fed SOMA & Repo Operations",
    category: "MACRO_RAW"
  },
  fiscal: {
    order: 8,
    labelId: "Lelang Treasury & Fiskal AS",
    labelEn: "US Treasury Auctions & Fiscal",
    category: "MACRO_RAW"
  },
  calendar: {
    order: 9,
    labelId: "Kalender Ekonomi, FedWatch & Earnings",
    labelEn: "Economic Calendar, FedWatch & Earnings",
    category: "MACRO_RAW"
  },
  fedsurvey: {
    order: 10,
    labelId: "Survei Regional The Fed",
    labelEn: "Regional Fed Surveys",
    category: "MACRO_RAW"
  },
  news_intel: {
    order: 11,
    labelId: "Radar Berita & Analisis Aset",
    labelEn: "News Radar & Asset Intelligence",
    category: "INTEL"
  },
  pd_positions: {
    order: 12,
    labelId: "Posisi & Settlement Fails Primary Dealer NY Fed",
    labelEn: "NY Fed Primary Dealer Positions & Fails",
    category: "MACRO_RAW"
  },
  fx_xccy: {
    order: 13,
    labelId: "Basis Cross-Currency FX (CME CIP)",
    labelEn: "FX Cross-Currency Basis (CME CIP)",
    category: "MACRO_RAW"
  },
  crypto_options: {
    order: 14,
    labelId: "Permukaan Opsi Kripto (Deribit)",
    labelEn: "Crypto Options Surface (Deribit)",
    category: "FLOW"
  },
  stablecoins: {
    order: 15,
    labelId: "Suplai & Peg Stablecoin (DefiLlama)",
    labelEn: "Stablecoin Supply & Peg (DefiLlama)",
    category: "FLOW"
  },
  crypto_onchain: {
    order: 16,
    labelId: "Metrik On-Chain Kripto (CoinMetrics)",
    labelEn: "Crypto On-Chain Telemetry (CoinMetrics)",
    category: "FLOW"
  },
  comex_stocks: {
    order: 17,
    labelId: "Stok Gudang Logam COMEX (Registered vs Eligible)",
    labelEn: "COMEX Metal Warehouse Stocks (Reg vs Elig)",
    category: "FLOW"
  },
  eia_energy: {
    order: 18,
    labelId: "Inventori Energi Mingguan EIA",
    labelEn: "EIA Weekly Energy Inventories",
    category: "MACRO_RAW"
  },
  cme_analytics: {
    order: 19,
    labelId: "Analitik Opsi & Kurva CME (RNSK / Basis-Mom)",
    labelEn: "CME Options & Curve Analytics (RNSK / Basis-Mom)",
    category: "FLOW"
  },
  cds_corporate: {
    order: 20,
    labelId: "Agregat CDS Korporasi CFTC (IG/HY)",
    labelEn: "CFTC Corporate CDS Aggregates (IG/HY)",
    category: "MACRO_RAW"
  },
  sector_rotation: {
    order: 21,
    labelId: "Rotasi Sektor & Valuasi P/E",
    labelEn: "Sector Rotation & Valuation P/E",
    category: "FLOW"
  },
  corporate_macro: {
    order: 22,
    labelId: "Siklus Laba & Pendapatan Korporasi",
    labelEn: "Corporate Earnings & Macro Cycle",
    category: "MACRO_RAW"
  },
  hyperliquid_perps: {
    order: 23,
    labelId: "Funding Multi-Venue Perpetual (Hyperliquid)",
    labelEn: "Multi-Venue Perpetual Funding (Hyperliquid)",
    category: "FLOW"
  },
  crypto_fundamentals: {
    order: 24,
    labelId: "Fundamental On-Chain & DeFi Kripto",
    labelEn: "Crypto On-Chain & DeFi Fundamentals",
    category: "FLOW"
  },
  prediction_markets: {
    order: 25,
    labelId: "Peluang Pasar Prediksi (Kalshi / Polymarket)",
    labelEn: "Prediction Market Odds (Kalshi / Polymarket)",
    category: "INTEL"
  },
  equity_alt: {
    order: 26,
    labelId: "Margin Debt FINRA, Shiller CAPE & TSMC",
    labelEn: "FINRA Margin Debt, Shiller CAPE & TSMC",
    category: "MACRO_RAW"
  },
  comex_deliveries: {
    order: 27,
    labelId: "Notifikasi Pengiriman MTD Logam COMEX",
    labelEn: "COMEX Metals MTD Delivery Notices",
    category: "FLOW"
  },
  fx_cb_comms: { order: 28, labelId: "Komunikasi & Pidato Bank Sentral G8", labelEn: "G8 Central Bank Comms & Speeches", category: "INTEL" },
  g7_cb_watch: { order: 29, labelId: "Matriks Harga Suku Bunga 8 Bank Sentral G8", labelEn: "G8 8-Central-Bank Rate Pricing Matrix", category: "MACRO_RAW" },
  multi_country_esi: { order: 30, labelId: "Indeks Kejutan Ekonomi 22 Negara (ESI)", labelEn: "22-Economy Multi-Country ESI & Spreads", category: "MACRO_RAW" }
}

export function assembleWatchCatalog(input: {
  readonly asOfUtc: string
  readonly metaRows: readonly (typeof watchSeriesMeta.$inferSelect)[]
  readonly latestBySeries: ReadonlyMap<
    string,
    {
      readonly latestTs: string | null
      readonly latestValue: number | null
      readonly obsCount: number
      readonly firstTs: string | null
    }
  >
  readonly impactPayload: Record<string, unknown> | null
  readonly domainStats: readonly {
    readonly domain: string
    readonly rowCount: number
    readonly entityCount: number
    readonly latestTs: string | null
  }[]
  readonly syncStates: readonly (typeof watchSyncState.$inferSelect)[]
}): WatchCatalogResponse {
  const byBlock = new Map<string, WatchCatalogSeriesItem[]>()
  let totalWithData = 0

  let activeSeriesCount = 0
  for (const row of input.metaRows) {
    const mj = (row.metaJson ?? {}) as Record<string, unknown>
    const active = mj.active === 0 || mj.active === false ? false : true
    if (!active) continue
    activeSeriesCount += 1
    const blockKey = (row.block || "OTHER").trim().toUpperCase()
    const hist = input.latestBySeries.get(row.seriesId)
    const latestTs =
      hist?.latestTs ?? (typeof mj.latest_ts === "string" && mj.latest_ts ? mj.latest_ts : null)
    const latestValue = hist?.latestValue ?? toFiniteNumber(mj.latest_value)
    const obsCount = hist?.obsCount ?? (toFiniteNumber(mj.obs_count) ?? 0)
    const firstTs = hist?.firstTs ?? row.expectedStart ?? null
    if (latestTs !== null && latestValue !== null) {
      totalWithData += 1
    }
    const item: WatchCatalogSeriesItem = {
      seriesId: row.seriesId,
      name: row.name,
      block: blockKey,
      tier: row.tier,
      unit: row.unit,
      valueFormat: row.valueFormat,
      freq: row.freq,
      primarySource: row.primarySource,
      expectedStart: row.expectedStart ?? null,
      firstTs,
      latestTs,
      latestValue,
      obsCount,
      active
    }
    const bucket = byBlock.get(blockKey) ?? []
    bucket.push(item)
    byBlock.set(blockKey, bucket)
  }

  const groups: WatchCatalogGroup[] = Array.from(byBlock.entries())
    .sort(([a], [b]) => {
      const oa = CATALOG_BLOCK_META[a]?.order ?? 99
      const ob = CATALOG_BLOCK_META[b]?.order ?? 99
      return oa !== ob ? oa - ob : a.localeCompare(b)
    })
    .map(([block, items]) => {
      const info = CATALOG_BLOCK_META[block]
      const frequencies = Array.from(
        new Set(items.map((i) => i.freq.trim().toUpperCase()).filter(Boolean))
      ).sort()
      const sources = Array.from(
        new Set(items.map((i) => i.primarySource.trim()).filter(Boolean))
      ).sort()
      const activeCount = items.filter((i) => i.active).length
      const withDataCount = items.filter((i) => i.latestTs !== null && i.latestValue !== null).length
      return {
        id: `block:${block.toLowerCase()}`,
        block,
        labelId: info?.labelId ?? `Blok ${block}`,
        labelEn: info?.labelEn ?? `Block ${block}`,
        category: info?.category ?? "OTHER",
        count: items.length,
        activeCount,
        withDataCount,
        frequencies,
        sources,
        items
      }
    })

  const domains: WatchCatalogDomainSummary[] = [...input.domainStats]
    .sort((a, b) => {
      const oa = CATALOG_DOMAIN_META[a.domain]?.order ?? 99
      const ob = CATALOG_DOMAIN_META[b.domain]?.order ?? 99
      return oa !== ob ? oa - ob : a.domain.localeCompare(b.domain)
    })
    .map((d) => {
      const info = CATALOG_DOMAIN_META[d.domain]
      return {
        domain: d.domain,
        labelId: info?.labelId ?? d.domain,
        labelEn: info?.labelEn ?? d.domain,
        category: info?.category ?? "FLOW",
        rowCount: d.rowCount,
        entityCount: d.entityCount,
        latestTs: d.latestTs
      }
    })

  const rawAssets = Array.isArray(input.impactPayload?.assets)
    ? (input.impactPayload?.assets as readonly Record<string, unknown>[])
    : []

  const assets: WatchCatalogAssetItem[] = rawAssets
    .map((a) => {
      const symbol = typeof a.symbol === "string" ? a.symbol : ""
      if (!symbol) return null
      const priceEod =
        a.price_eod && typeof a.price_eod === "object"
          ? (a.price_eod as Record<string, unknown>)
          : null
      return {
        symbol,
        name: typeof a.name === "string" ? a.name : symbol,
        group: typeof a.group === "string" ? a.group : "OTHER",
        priceSeriesId: `PRICE:${symbol}`,
        close: toFiniteNumber(priceEod?.close),
        chg1dPct: toFiniteNumber(priceEod?.chg_1d_pct),
        chg20dPct: toFiniteNumber(priceEod?.chg_20d_pct),
        asOf: typeof priceEod?.as_of === "string" ? priceEod.as_of : null,
        score: toFiniteNumber(a.score),
        verdict: typeof a.verdict === "string" ? a.verdict : null
      } satisfies WatchCatalogAssetItem
    })
    .filter((a): a is WatchCatalogAssetItem => a !== null)

  return {
    asOfUtc: input.asOfUtc,
    totalSeries: activeSeriesCount,
    totalWithData,
    totalAssets: assets.length,
    totalDomains: domains.length,
    groups,
    domains,
    assets,
    syncStates: input.syncStates
  }
}

function loadWatchCatalogUncached() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const [metaRows, latestHistoryRes, impactSnaps, syncStates, domainRes, newsRes] =
      yield* Effect.all(
        [
          dbService.query(
            (db) =>
              db
                .select()
                .from(watchSeriesMeta)
                .orderBy(asc(watchSeriesMeta.block), asc(watchSeriesMeta.tier), asc(watchSeriesMeta.seriesId)),
            "catalogSeriesMeta"
          ),
          dbService.query(
            (db) =>
              db.execute(sql`
                SELECT
                  m.series_id,
                  h.ts AS latest_ts,
                  h.value AS latest_value,
                  agg.obs_count,
                  agg.first_ts
                FROM watch_series_meta m
                CROSS JOIN LATERAL (
                  SELECT ts, value
                  FROM watch_series_history
                  WHERE vintage_ts = 'realtime'
                    AND series_id = m.series_id
                  ORDER BY ts DESC
                  LIMIT 1
                ) h
                JOIN (
                  SELECT series_id, COUNT(*)::int AS obs_count, MIN(ts) AS first_ts
                  FROM watch_series_history
                  WHERE vintage_ts = 'realtime'
                  GROUP BY series_id
                ) agg ON agg.series_id = m.series_id
              `),
            "catalogLatestHistory"
          ),
          dbService.query(
            (db) => db.select().from(watchSnapshots).where(eq(watchSnapshots.key, "assets:impact")),
            "catalogImpactSnapshot"
          ),
          dbService.query(
            (db) => db.select().from(watchSyncState).orderBy(asc(watchSyncState.streamKey)),
            "catalogSyncStates"
          ),
          dbService.query(
            (db) =>
              db.execute(sql`
                SELECT
                  domain,
                  COUNT(*)::int AS row_count,
                  COUNT(DISTINCT entity_key)::int AS entity_count,
                  MAX(record_ts) AS latest_ts
                FROM watch_domain_raw
                GROUP BY domain
                ORDER BY domain ASC
              `),
            "catalogDomainStats"
          ),
          dbService.query(
            (db) =>
              db.execute(sql`
                SELECT
                  COUNT(*)::int AS row_count,
                  MAX(published_at) AS latest_ts
                FROM watch_news_intel
              `),
            "catalogNewsStats"
          )
        ],
        { concurrency: "unbounded" }
      )

    const latestBySeries = new Map<
      string,
      {
        readonly latestTs: string | null
        readonly latestValue: number | null
        readonly obsCount: number
        readonly firstTs: string | null
      }
    >()
    for (const row of extractSqlRows<{
      readonly series_id: string
      readonly latest_ts: string | null
      readonly latest_value: number | null
      readonly obs_count: number | null
      readonly first_ts: string | null
    }>(latestHistoryRes)) {
      const val = toFiniteNumber(row.latest_value)
      latestBySeries.set(String(row.series_id), {
        latestTs: row.latest_ts ? String(row.latest_ts) : null,
        latestValue: val,
        obsCount: Number(row.obs_count ?? 0),
        firstTs: row.first_ts ? String(row.first_ts) : null
      })
    }

    const domainStats: {
      readonly domain: string
      readonly rowCount: number
      readonly entityCount: number
      readonly latestTs: string | null
    }[] = extractSqlRows<{
      readonly domain: string
      readonly row_count: number | null
      readonly entity_count: number | null
      readonly latest_ts: string | null
    }>(domainRes).map((row) => ({
      domain: String(row.domain),
      rowCount: Number(row.row_count ?? 0),
      entityCount: Number(row.entity_count ?? 0),
      latestTs: row.latest_ts ? String(row.latest_ts) : null
    }))

    const newsStat = extractSqlRows<{
      readonly row_count: number | null
      readonly latest_ts: string | null
    }>(newsRes)[0]
    if (newsStat && Number(newsStat.row_count ?? 0) > 0) {
      domainStats.push({
        domain: "news_intel",
        rowCount: Number(newsStat.row_count ?? 0),
        entityCount: Number(newsStat.row_count ?? 0),
        latestTs: newsStat.latest_ts ? String(newsStat.latest_ts) : null
      })
    }

    const impactSnap = impactSnaps[0]
    const asOfUtc =
      impactSnap?.asOfUtc ?? syncStates[0]?.lastSyncUtc ?? new Date().toISOString()

    return assembleWatchCatalog({
      asOfUtc,
      metaRows,
      latestBySeries,
      impactPayload: (impactSnap?.payloadJson ?? null) as Record<string, unknown> | null,
      domainStats,
      syncStates
    })
  })
}

const catalogCache = createSingleFlightTtlCache<WatchCatalogResponse>(
  WATCH_READ_CACHE_TTL_MS,
  "watch_catalog"
)

export function getWatchCatalog() {
  return catalogCache
    .getOrLoad(loadWatchCatalogUncached)
    .pipe(
      Effect.map((entry) => entry.value),
      Effect.withSpan("watch.getCatalog")
    )
}

export function clearWatchCatalogCache(): void {
  catalogCache.clear()
}
