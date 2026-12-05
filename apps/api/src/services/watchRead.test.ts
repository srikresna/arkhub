import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { Effect, Exit } from "effect"
import {
  assembleWatchCatalog,
  buildFinraDailyRollup,
  clampSafeLimit,
  computeSeriesRangeStart,
  getWatchCatalog,
  getWatchFlowDomain,
  getWatchResearch,
  getWatchSeriesBatch,
  MAX_PREFERENCES_LAYOUT_BYTES,
  MAX_PREFERENCES_WATCHLIST_LENGTH,
  nextIsoDate,
  normalizeSeriesRange,
  parseBatchSeriesIds,
  parseIsoDateParam,
  roundPrice,
  validateWatchPreferencesPatch
} from "./watchRead"
import {
  acquireUserSseSlot,
  getActiveUserSseCount,
  MAX_SSE_CONNECTIONS_PER_USER,
  releaseUserSseSlot
} from "../routes/watch"
import { MACRO_BUNDLE_SERIES, orderMacroCalendarUpcomingFirst } from "./watchReadMacro"
import { enrichCorrelationWithDiagnostics2025 } from "./watchQuant"
import { safeDecodeSeriesId } from "./watchSql"
import { computeCrossAssetQuant, getWatchGlossaryList, WATCH_GLOSSARY, WATCH_GLOSSARY_I095 } from "@phark/shared"
import {
  buildMasterMacroConclusion,
  buildPillarConclusion
} from "../../../terminal/src/workspaces/macro/macroSynthesis"

describe("watchRead domain helpers", () => {
  test("rounds prices with FX 5dp and gold/index 2dp precision", () => {
    expect(roundPrice(1.0885432, 1.0885)).toBe(1.08854)
    expect(roundPrice(3640.126, 3640.0)).toBe(3640.13)
    expect(roundPrice(159.5614, 159.56)).toBe(159.561)
  })

  test("exposes getWatchResearch Effect factory", () => {
    expect(typeof getWatchResearch).toBe("function")
    const eff = getWatchResearch()
    expect(eff).toBeDefined()
  })
})

describe("beginner glossary catalog", () => {
  test("includes all COT categories, pillars, and identity/KPI entries in ID and EN without daily analogies", () => {
    const list = getWatchGlossaryList()
    expect(list.length).toBeGreaterThanOrEqual(24)
    expect(WATCH_GLOSSARY["cot_asset_manager"]?.plainId.length).toBeGreaterThan(20)
    expect(WATCH_GLOSSARY["cot_leveraged_funds"]?.plainEn.length).toBeGreaterThan(20)
    expect(WATCH_GLOSSARY["pillar_c"]?.plainId).toContain("2%")

    const requiredKeys = [
      "fisher_identity",
      "curve_slope",
      "sahm_rule",
      "net_liquidity",
      "us10y_nominal",
      "us10y_real",
      "hy_credit_oas",
      "acm_term_premium",
      "r_star",
      "cmdi_distress",
      "morning_digest",
      "global_sovereign_yields",
      "btp_bund_spread",
      "hqm_credit_curve",
      "cftc_cds_aggregates",
      "sector_rotation_pe",
      "corporate_macro_cycle",
      "ofac_shadow_fleet",
      "f13_etf_crowding",
      "etf_concentration_flows",
      "ndx100_breadth",
      "etf_total_return_ratios",
      "vvix_cor_vol",
      "ofr_stfm_fsi",
      "primary_dealer_capacity",
      "fiscal_mts_allotments",
      "mof_jp_weekly_flows",
      "tic_capital_flows",
      "imf_cofer_irfcl",
      "deribit_dvol_skew",
      "cme_rnsk_basis_momentum",
      "comex_registered_eligible",
      "fx_xccy_cip_basis",
      "stablecoin_onchain_mvrv",
      "treasury_basis_trade_squeeze"
    ]
    expect(Object.keys(WATCH_GLOSSARY_I095)).toHaveLength(13)
    for (const key of requiredKeys) {
      const entry = WATCH_GLOSSARY[key]
      expect(entry).toBeDefined()
      expect(entry?.plainId.length).toBeGreaterThan(30)
      expect(entry?.plainEn.length).toBeGreaterThan(30)
      expect(entry?.formula?.length).toBeGreaterThan(5)
      expect(entry?.foundationId.length).toBeGreaterThan(40)
      expect(entry?.foundationEn.length).toBeGreaterThan(40)
      expect(entry?.marketImpactId.length).toBeGreaterThan(20)
      expect(entry?.marketImpactEn.length).toBeGreaterThan(20)
    }

    for (const entry of list) {
      const combined = `${entry.plainId} ${entry.foundationId} ${entry.marketImpactId}`.toLowerCase()
      expect(combined).not.toContain("analogi")
    }
  })
})

describe("macro pillar synthesis alignment", () => {
  test("never emits contradictory prose against backend pillars.py states", () => {
    const pA = buildPillarConclusion("A", -0.1, "RESTRICTIVE")
    expect(pA.verdictId.toLowerCase()).toContain("ketat")
    expect(pA.verdictId.toLowerCase()).not.toContain("sedang netral")
    expect(pA.verdictEn.toLowerCase()).toContain("tight")
    expect(pA.verdictEn.toLowerCase()).not.toContain("near neutral")

    const pD = buildPillarConclusion("D", 0.35, "ACCELERATING")
    expect(pD.verdictId.toLowerCase()).not.toContain("stabil")
    expect(pD.verdictId.toLowerCase()).toContain("menguat")
    expect(pD.verdictEn.toLowerCase()).toContain("accelerating")

    const pE = buildPillarConclusion("E", -0.15, "CONTRACTING")
    expect(pE.verdictId.toLowerCase()).not.toContain("datar")
    expect(pE.verdictId.toLowerCase()).toContain("menyusut")
    expect(pE.verdictEn.toLowerCase()).toContain("contracting")

    const pF = buildPillarConclusion("F", -0.2, "ELEVATED")
    expect(pF.verdictId.toLowerCase()).not.toContain("terkendali")
    expect(pF.verdictId.toLowerCase()).toContain("meningkat")
    expect(pF.verdictEn.toLowerCase()).toContain("elevated")

    const pC = buildPillarConclusion("C", -0.1, "REACCEL(high)")
    expect(pC.verdictId.toLowerCase()).not.toContain("stabil")
    expect(pC.verdictEn.toLowerCase()).toContain("reaccelerating")

    const pB = buildPillarConclusion("B", 0.1, "RISING")
    expect(pB.verdictId.toLowerCase()).toContain("menanjak")
    expect(pB.verdictEn.toLowerCase()).toContain("rising")

    const masterRiskOn = buildMasterMacroConclusion(0.38, "RISK-ON", [
      { block: "D", z: 0.4, state: "ACCELERATING" }
    ])
    expect(masterRiskOn.badgeId).toBe("RISK-ON")
    expect(masterRiskOn.badgeId).not.toContain("NETRAL")

    const masterRiskOff = buildMasterMacroConclusion(-0.38, "RISK-OFF", [
      { block: "E", z: -0.4, state: "CONTRACTING" }
    ])
    expect(masterRiskOff.badgeId).toContain("RISK-OFF")
    expect(masterRiskOff.badgeId).not.toContain("NETRAL")
  })
})

describe("rich watch API helpers", () => {
  test("parses and deduplicates batch series IDs", () => {
    expect(parseBatchSeriesIds("PRICE:XAUUSD, FRED%3ADFII10, PRICE:XAUUSD, , BREADTH:PCT_ADVANCING")).toEqual([
      "PRICE:XAUUSD",
      "FRED:DFII10",
      "BREADTH:PCT_ADVANCING"
    ])
    expect(parseBatchSeriesIds("")).toEqual([])
    expect(parseBatchSeriesIds(undefined)).toEqual([])
  })

  test("normalizes series ranges and computes UTC cutoff dates", () => {
    expect(normalizeSeriesRange(undefined)).toBe("1Y")
    expect(normalizeSeriesRange("max")).toBe("MAX")
    expect(normalizeSeriesRange("5y")).toBe("5Y")
    expect(normalizeSeriesRange("2Y")).toBeNull()

    const ref = new Date("2026-12-03T10:00:00Z")
    expect(computeSeriesRangeStart("1M", ref)).toBe("2026-11-03")
    expect(computeSeriesRangeStart("3M", ref)).toBe("2026-09-03")
    expect(computeSeriesRangeStart("1Y", ref)).toBe("2025-12-03")
    expect(computeSeriesRangeStart("5Y", ref)).toBe("2021-12-03")
    expect(computeSeriesRangeStart("MAX", ref)).toBeNull()
  })

  test("validates ISO date params and computes exclusive upper bound date", () => {
    expect(parseIsoDateParam("2026-11-30")).toBe("2026-11-30")
    expect(parseIsoDateParam("2026-02-30")).toBeNull()
    expect(parseIsoDateParam("2026/11/30")).toBeNull()
    expect(nextIsoDate("2026-11-30")).toBe("2026-12-01")
    expect(nextIsoDate("2026-12-31")).toBe("2027-01-01")
  })

  test("aggregates multi-venue FINRA short volume weighted by total volume per trade date", () => {
    const rollup = buildFinraDailyRollup([
      {
        recordTs: "2026-11-28",
        subKey: "FNQC",
        payloadJson: { short_volume: 2000000, short_exempt_volume: 20000, total_volume: 2000000 }
      },
      {
        recordTs: "2026-11-28",
        subKey: "CNMS",
        payloadJson: { short_volume: 1000000, short_exempt_volume: 10000, total_volume: 3000000 }
      },
      {
        recordTs: "2026-11-27",
        subKey: "CNMS",
        payloadJson: { short_volume: 400000, short_exempt_volume: 5000, total_volume: 1000000 }
      }
    ])

    expect(rollup.length).toBe(2)
    expect(rollup[0]?.tradeDate).toBe("2026-11-27")
    expect(rollup[0]?.shortRatio).toBe(0.4)
    expect(rollup[1]?.tradeDate).toBe("2026-11-28")
    expect(rollup[1]?.shortVolume).toBe(3000000)
    expect(rollup[1]?.totalVolume).toBe(5000000)
    expect(rollup[1]?.shortRatio).toBe(0.6)
    expect(rollup[1]?.shortExemptRatio).toBe(0.006)
    expect(rollup[1]?.venueCount).toBe(2)
    expect(rollup[1]?.venues).toEqual(["CNMS", "FNQC"])
  })

  test("assembles structured Data Catalog with groups, domains, and assets", () => {
    const now = new Date("2026-12-03T10:00:00Z")
    const catalog = assembleWatchCatalog({
      asOfUtc: "2026-12-03T10:00:00Z",
      metaRows: [
        {
          seriesId: "PRICE:XAUUSD",
          name: "Gold Spot EOD",
          block: "PRICE",
          tier: 0,
          unit: "price",
          valueFormat: "{:.2f}",
          freq: "D",
          primarySource: "FMP",
          expectedStart: "2015-01-01",
          metaJson: { active: 1 },
          updatedAt: now
        },
        {
          seriesId: "FRED:DFII10",
          name: "10Y TIPS Real Yield",
          block: "B",
          tier: 1,
          unit: "%",
          valueFormat: "{:.2f}%",
          freq: "D",
          primarySource: "FRED",
          expectedStart: "2003-01-02",
          metaJson: { active: 1, latest_ts: "2026-12-01", latest_value: 2.05, obs_count: 100 },
          updatedAt: now
        },
        {
          seriesId: "BREADTH:PCT_ADVANCING",
          name: "S&P 500 Advancing Constituents (%)",
          block: "BREADTH",
          tier: 1,
          unit: "%",
          valueFormat: "{:.1f}%",
          freq: "D",
          primarySource: "FMP",
          expectedStart: "2025-01-01",
          metaJson: { active: 1 },
          updatedAt: now
        }
      ],
      latestBySeries: new Map([
        [
          "PRICE:XAUUSD",
          { latestTs: "2026-12-02", latestValue: 3120.5, obsCount: 2800, firstTs: "2015-01-02" }
        ],
        [
          "BREADTH:PCT_ADVANCING",
          { latestTs: "2026-12-02", latestValue: 64.2, obsCount: 220, firstTs: "2025-01-02" }
        ]
      ]),
      impactPayload: {
        assets: [
          {
            symbol: "XAUUSD",
            name: "Gold Spot",
            group: "METALS",
            score: 0.42,
            verdict: "TAILWIND",
            price_eod: { close: 3120.5, chg_1d_pct: 0.8, chg_20d_pct: 4.1, as_of: "2026-12-02" }
          }
        ]
      },
      domainStats: [
        { domain: "finra", rowCount: 1200, entityCount: 40, latestTs: "2026-12-02" },
        { domain: "cot", rowCount: 4500, entityCount: 15, latestTs: "2026-11-26" }
      ],
      syncStates: []
    })

    expect(catalog.totalSeries).toBe(3)
    expect(catalog.totalWithData).toBe(3)
    expect(catalog.totalAssets).toBe(1)
    expect(catalog.totalDomains).toBe(2)
    expect(catalog.groups.map((g) => g.block)).toEqual(["B", "PRICE", "BREADTH"])
    expect(catalog.groups[0]?.items[0]?.latestValue).toBe(2.05)
    expect(catalog.groups[1]?.items[0]?.latestValue).toBe(3120.5)
    expect(catalog.domains.map((d) => d.domain)).toEqual(["cot", "finra"])
    expect(catalog.assets[0]?.priceSeriesId).toBe("PRICE:XAUUSD")

    expect(getWatchSeriesBatch(["PRICE:XAUUSD"])).toBeDefined()
    expect(getWatchCatalog()).toBeDefined()
    expect(getWatchFlowDomain("finra", "NVDA", 100, { from: "2026-11-01", to: "2026-12-01" })).toBeDefined()

    const orderedCal = orderMacroCalendarUpcomingFirst(
      [
        { recordTs: "2026-12-01T12:30:00Z", name: "Past ISM" },
        { recordTs: "2026-12-10T18:00:00Z", name: "Upcoming FOMC" },
        { recordTs: "2026-12-05T13:30:00Z", name: "Upcoming NFP" },
        { recordTs: "2026-11-28T13:30:00Z", name: "Older GDP" }
      ],
      "2026-12-03T10:00:00Z"
    )
    expect(orderedCal.map((r) => r.name)).toEqual([
      "Upcoming NFP",
      "Upcoming FOMC",
      "Past ISM",
      "Older GDP"
    ])
  })

  test("guards non-finite limit params, malformed URI series IDs, preferences caps, and SSE slot caps", async () => {
    expect(clampSafeLimit(Number("abc"), 400, 10, 4000)).toBe(400)
    expect(clampSafeLimit(Number.POSITIVE_INFINITY, 400, 10, 4000)).toBe(400)
    expect(clampSafeLimit(5, 400, 10, 4000)).toBe(10)
    expect(clampSafeLimit(99999, 400, 10, 4000)).toBe(4000)

    const badUri = await Effect.runPromiseExit(safeDecodeSeriesId("%ZZ"))
    expect(Exit.isFailure(badUri)).toBe(true)

    const tooManySymbols = Array.from(
      { length: MAX_PREFERENCES_WATCHLIST_LENGTH + 1 },
      (_, i) => `SYM${i}`
    )
    expect(
      Exit.isFailure(await Effect.runPromiseExit(validateWatchPreferencesPatch({ watchlist: tooManySymbols })))
    ).toBe(true)

    expect(
      Exit.isFailure(
        await Effect.runPromiseExit(validateWatchPreferencesPatch({ watchlist: ["XAUUSD", "BAD SYMBOL!"] }))
      )
    ).toBe(true)

    expect(
      Exit.isFailure(
        await Effect.runPromiseExit(
          validateWatchPreferencesPatch({
            layout: { blob: "x".repeat(MAX_PREFERENCES_LAYOUT_BYTES + 10) }
          })
        )
      )
    ).toBe(true)

    const validPrefs = await Effect.runPromise(
      validateWatchPreferencesPatch({
        watchlist: ["xauusd", "ES1"],
        layout: { compact: true }
      })
    )
    expect(validPrefs.watchlist).toEqual(["XAUUSD", "ES1"])

    const testUser = "sse-cap-test-user"
    for (let i = 0; i < MAX_SSE_CONNECTIONS_PER_USER; i += 1) {
      expect(acquireUserSseSlot(testUser)).toBe(true)
    }
    expect(acquireUserSseSlot(testUser)).toBe(false)
    expect(getActiveUserSseCount(testUser)).toBe(MAX_SSE_CONNECTIONS_PER_USER)
    for (let i = 0; i < MAX_SSE_CONNECTIONS_PER_USER; i += 1) {
      releaseUserSseSlot(testUser)
    }
    expect(getActiveUserSseCount(testUser)).toBe(0)
  })

  test("passes through sovereignGbond and fxHedgeRebalancing carry fields in diagnostics_2025 correlation enrichment", () => {
    const base = computeCrossAssetQuant({})
    const enriched = enrichCorrelationWithDiagnostics2025(
      base,
      {
        fxHedgeRebalancing: {
          state: "RATE_DRIVEN",
          usAu2yCarryBp: 34.5,
          usCa2yCarryBp: 81.2,
          btpBund10yBp: 124.8
        },
        sovereignGbond: {
          asOf: "2026-12-03",
          seriesCount: 10,
          spreads: {
            btpBund10y: { asOf: "2026-12-03", valueBp: 124.8, chg20dBp: -4.2, z60d: -0.35, state: "CALM", nObs: 220 }
          },
          yields: {},
          history: [],
          summaryEn: "BTP-Bund 10Y at 124.8bp (CALM).",
          summaryId: "Spread BTP-Bund 10Y di 124.8bp (CALM)."
        }
      },
      "2026-12-03T00:00:00Z"
    )
    expect(enriched.sovereignGbond).toBeDefined()
    expect((enriched.sovereignGbond as { readonly seriesCount?: number } | null)?.seriesCount).toBe(10)
    expect((enriched.fxHedgeRebalancing as { readonly usAu2yCarryBp?: number } | null)?.usAu2yCarryBp).toBe(34.5)
    expect(enrichCorrelationWithDiagnostics2025(base, null).sovereignGbond).toBeNull()
  })

  test("MACRO_BUNDLE_SERIES has zero duplicates, omits dead series, and covers I-095 + I-097 expansion series", () => {
    const unique = new Set(MACRO_BUNDLE_SERIES)
    expect(unique.size).toBe(MACRO_BUNDLE_SERIES.length)
    for (const dead of [
      "EODHD:POLICY_BOE",
      "CLEVE:NOW_CPI_MOM",
      "FMP:US_GDP_Q",
      "FMP:US_POTENTIAL_GDP_Q"
    ]) {
      expect(unique.has(dead)).toBe(false)
    }
    for (const sid of [
      "CLEVE:NOWCAST",
      "CLEVE:RECPROB_F12",
      "FRED:BUSLOANS",
      "FRED:CASACBW027SBOG",
      "FRED:CREACBW027SBOG",
      "FRED:DPSACBW027SBOG",
      "FRED:ULCNFB",
      "FISCAL:DEBT_INTRAGOV",
      "FISCAL:DEBT_PUBLIC",
      "MOF_BOJ:JP_INWARD_TOTAL",
      "TIC:UST_HOLDINGS_BELGIUM",
      "TIC:UST_HOLDINGS_OFFICIAL_BILLS",
      "IMF:IRFCL_GOLD_USD_BN_IN",
      "IMF:IRFCL_RESERVES_USD_BN_SG",
      "GLOBAL:OIS_1M_UK",
      "GLOBAL:OIS_3M_UK",
      "GLOBAL:OIS_6M_UK",
      "GLOBAL:OIS_9M_UK",
      "GLOBAL:OIS_1Y_UK",
      "GLOBAL:OIS_18M_UK",
      "GLOBAL:OIS_2Y_UK",
      "GLOBAL:JSDA_TRR_ON_JP",
      "GLOBAL:JSDA_TRR_1M_JP",
      "GLOBAL:JSDA_TRR_3M_JP",
      "GLOBAL:JSDA_TRR_6M_JP",
      "GLOBAL:JSDA_TRR_1Y_JP",
      "GLOBAL:YIELD_1Y_JP",
      "FISCAL:AUCTION_30Y_DEALER_PCT",
      "FISCAL:AUCTION_10Y_DIRECT_PCT",
      "FISCAL:AUCTION_30Y_DIRECT_PCT",
      "FISCAL:MTS_RECEIPTS_M",
      "FISCAL:MTS_OUTLAYS_M",
      "FISCAL:MTS_BALANCE_FYTD",
      "OFR:FSI_CREDIT",
      "OFR:FSI_EQUITY",
      "OFR:FSI_SAFE_ASSETS",
      "OFR:FSI_FUNDING",
      "OFR:FSI_VOLATILITY",
      "OFR:REPO_GCF_UST_RATE",
      "OFR:REPO_TRI_UST_RATE",
      "OFR:MMF_UST",
      "OFR:MMF_REPO_TOT",
      "OFR:MMF_REPO_YIELD",
      "GLOBAL:YIELD_5Y_UK",
      "GLOBAL:YIELD_20Y_UK",
      "GLOBAL:REAL_10Y_UK",
      "GLOBAL:YIELD_5Y_JP",
      "GLOBAL:YIELD_20Y_JP",
      "GLOBAL:YIELD_30Y_JP",
      "GLOBAL:BIS_DSR_CN",
      "GLOBAL:BIS_CREDIT_GAP_JP",
      "GLOBAL:POLICY_RBA",
      "GLOBAL:POLICY_BOC",
      "GLOBAL:POLICY_SNB",
      "GLOBAL:POLICY_PBOC",
      "MOF_BOJ:JP_OUTWARD_TOTAL",
      "MOF_BOJ:JP_INWARD_BONDS",
      "MOF_BOJ:JP_INWARD_EQUITIES",
      "IMF:COFER_JPY_SHARE",
      "IMF:COFER_GBP_SHARE",
      "IMF:COFER_CNY_SHARE",
      "IMF:IRFCL_GOLD_TONNES_TR",
      "IMF:IRFCL_GOLD_TONNES_SG",
      "IMF:IRFCL_GOLD_TONNES_BR",
      "IMF:IRFCL_GOLD_TONNES_JP"
    ]) {
      expect(unique.has(sid)).toBe(true)
    }
  })

  test("edited API watch files contain zero code comments", () => {
    const files = [
      resolve(import.meta.dir, "watchRead.ts"),
      resolve(import.meta.dir, "watchReadMacro.ts"),
      resolve(import.meta.dir, "watchReadMacroSeries.ts"),
      resolve(import.meta.dir, "../routes/watch.ts"),
      resolve(import.meta.dir, "watchRead.test.ts")
    ]
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    for (const file of files) {
      const content = readFileSync(file, "utf8")
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
    }
  })
})
