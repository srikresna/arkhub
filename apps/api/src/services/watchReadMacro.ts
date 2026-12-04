import { Effect } from "effect"
import { and, asc, desc, eq, gte, inArray, like, lte, ne, notLike, or, sql } from "drizzle-orm"
import {
  DbService,
  watchDomainRaw,
  watchSeriesMeta,
  watchSnapshots
} from "@phark/db"
import { createSingleFlightTtlCache, extractSqlRows } from "./watchSql"
import { WATCH_READ_CACHE_TTL_MS } from "./watchReadHelpers"

const MACRO_BUNDLE_SERIES: readonly string[] = [
  "FRED:DFF",
  "FRED:IORB",
  "FRED:SOFR",
  "FRED:ECBDFR",
  "EODHD:POLICY_BOE",
  "GLOBAL:POLICY_BOE",
  "GLOBAL:POLICY_BOJ",
  "GLOBAL:YIELD_2Y_DE",
  "GLOBAL:YIELD_2Y_JP",
  "GLOBAL:YIELD_2Y_UK",
  "TREASURY:PAR_1M",
  "TREASURY:PAR_1_5Y",
  "TREASURY:PAR_3M",
  "TREASURY:PAR_6M",
  "TREASURY:PAR_1Y",
  "FRED:DGS2",
  "TREASURY:PAR_3Y",
  "TREASURY:PAR_5Y",
  "TREASURY:PAR_7Y",
  "FRED:DGS10",
  "TREASURY:PAR_20Y",
  "FRED:DGS30",
  "FRED:T10Y3M",
  "FRED:DFII5",
  "FRED:DFII10",
  "FRED:DFII20",
  "FRED:DFII30",
  "FRED:T5YIE",
  "FRED:T10YIE",
  "FRED:T5YIFR",
  "FRED:THREEFYTP10",
  "CAL:FOMC_DOT_2026",
  "CAL:FOMC_DOT_2027",
  "CAL:FOMC_DOT_2028",
  "CAL:FOMC_DOT_2029",
  "CAL:FOMC_LONGER",
  "NYFED:ACMTP01",
  "NYFED:ACMTP02",
  "NYFED:ACMTP05",
  "NYFED:ACMTP10",
  "NYFED:LW_RSTAR",
  "NYFED:HLW_RSTAR",
  "CLEVE:EXPINF_1Y",
  "CLEVE:EXPINF_10Y",
  "CLEVE:REALRATE_1Y",
  "CLEVE:REALRATE_10Y",
  "CLEVE:IRP_10Y_MODEL",
  "CLEVE:RRP_10Y_MODEL",
  "FRED:CPIAUCSL",
  "FRED:CPILFESL",
  "FRED:PCEPILFE",
  "FRED:PPIFIS",
  "FRED:WPSFD49507",
  "FRED:MEDCPIM158SFRBCLE",
  "FRED:STICKCPIM158SFRBATL",
  "FRED:FLEXCPIM158SFRBATL",
  "FRED:PMAIZMTUSDM",
  "FRED:PWHEAMTUSDM",
  "FRED:DALLAS_TRIM_12M",
  "NYFED:MCT",
  "FRED:CORESTICKM159SFRBATL",
  "FRED:MICH",
  "NYFED:GSCPI",
  "FRED:DCOILWTICO",
  "FRED:DCOILBRENTEU",
  "FRED:DHHNGSP",
  "FRED:GASREGW",
  "CLEVE:RECPROB",
  "PHILLY:ANXIOUS",
  "FRED:CFNAIMA3",
  "FRED:SAHMREALTIME",
  "FRED:ICSA",
  "FRED:CCSA",
  "FRED:UNRATE",
  "FRED:U6RATE",
  "FRED:PAYEMS",
  "FRED:JTSJOL",
  "FRED:CES0500000003",
  "FRED:FRBATLWGT3MMAWMHWGO",
  "ATL:WGT",
  "FRED:UMCSENT",
  "FRED:GACDFSA066MSFRBPHI",
  "FRED:PPCDFSA066MSFRBPHI",
  "FRED:ADXTNO",
  "FRED:DGORDER",
  "FRED:BOPGSTB",
  "FRED:DEXCHUS",
  "FRED:DEXUSEU",
  "FRED:DEXJPUS",
  "FRED:DEXUSUK",
  "FRED:GDPNOW",
  "FRED:INDPRO",
  "FRED:RSAFS",
  "FRED:HOUST",
  "FRED:PERMIT",
  "FRED:MORTGAGE30US",
  "NYFED:ESMS_HEADLINE",
  "NYFED:ESMS_NEW_ORDERS",
  "NYFED:ESMS_PRICES_PAID",
  "FRED:WALCL",
  "FRED:ECBASSETSW",
  "FRED:JPNASSETS",
  "FISCAL:TGA_DAILY",
  "FRED:RRPONTSYD",
  "FRED:ANFCI",
  "FRED:WRESBAL",
  "FRED:M2SL",
  "FRED:DCPF3M",
  "FRED:COMPOUT",
  "FRED:DPCREDIT",
  "EODHD:FS_EFFR_SOFR",
  "EODHD:FS_EFFR_TARGET_MID",
  "EODHD:FS_OBFR_EFFR",
  "EODHD:FS_SOFR_TARGET_LOWER",
  "EODHD:FS_TARGET_UPPER_SOFR",
  "EODHD:FS_TGCR_BGCR",
  "NYFED:SOFR_P1",
  "NYFED:SOFR_P25",
  "NYFED:SOFR_P75",
  "NYFED:SOFR_P99",
  "NYFED:SRF_TOTAL",
  "OFR:REPO_DVP_RATE",
  "OFR:REPO_DVP_VOL",
  "FISCAL:DEBT_TOTAL",
  "FRED:A091RC1Q027SBEA",
  "FRED:FYFSGDA188S",
  "FRED:BAMLH0A0HYM2",
  "FRED:BAMLC0A0CM",
  "FRED:DRTSCILM",
  "FRED:TOTBKCR",
  "FRED:TOTLL",
  "FEDBOARD:EBP",
  "FEDBOARD:GZ_SPREAD",
  "FEDBOARD:EBP_RECPROB",
  "FEDBOARD:FCIG_3YR",
  "FEDBOARD:FCIG_1YR",
  "GLOBAL:BIS_CREDIT_GAP_US",
  "EODHD:CMDI",
  "EODHD:CMDI_IG",
  "EODHD:CMDI_HY",
  "FRED:VIXCLS",
  "CBOE:VIX9D",
  "FRED:VXVCLS",
  "CBOE:VIX6M",
  "FRED:VXNCLS",
  "FRED:GVZCLS",
  "FRED:OVXCLS",
  "CBOE:SKEW",
  "YAHOO:MOVE",
  "NYFED:HHDC_DQ90_FLOW_CC",
  "NYFED:HHDC_DQ90_FLOW_AUTO",
  "NYFED:HHDC_DQ90_FLOW_MORTGAGE",
  "NYFED:HHDC_DQ90_FLOW_STUDENT",
  "GEO:GPR",
  "GEO:GPRD",
  "GEO:HARPEX",
  "EODHD:BDI",
  "LME:CA_STOCKS",
  "EODHD:GBOND_DE10Y",
  "EODHD:GBOND_JP10Y",
  "EODHD:GBOND_UK10Y",
  "EODHD:GBOND_AU10Y",
  "EODHD:GBOND_AU2Y",
  "EODHD:GBOND_CA10Y",
  "EODHD:GBOND_CA2Y",
  "EODHD:GBOND_CH10Y",
  "EODHD:GBOND_IT10Y",
  "EODHD:GBOND_FR10Y",
  "EODHD:HQM_PAR_10Y",
  "EODHD:HQM_PAR_30Y",
  "EODHD:RE_REAL_YOY_US",
  "FMP:RETAIL_MONEY_FUNDS",
  "FMP:CC_APR_BANKS",
  "FMP:NOMINAL_GDP",
  "FMP:NOMINAL_POTENTIAL_GDP",
  "FMP:US_GDP_Q",
  "FMP:US_POTENTIAL_GDP_Q",
  "CBOE:VVIX",
  "CBOE:COR1M",
  "CBOE:COR3M",
  "CBOE:RVX",
  "CBOE:VIX1D",
  "OFR:REPO_GCF_RATE",
  "OFR:REPO_TRI_RATE",
  "OFR:FSI_TOTAL",
  "OFR:FSI_US",
  "OFR:MMF_TOT",
  "OFR:MMF_REPO_FICC",
  "FRED:DBAA",
  "FRED:DAAA",
  "FRED:JTSQUR",
  "FRED:JTSHIR",
  "FRED:JTSLDR",
  "FRED:ECIWAG",
  "FRED:WLRRAL",
  "FRED:WLCFLPCL",
  "FRED:STLFSI4",
  "CLEVE:NOW_CORE_CPI_MOM",
  "CLEVE:NOW_PCE_MOM",
  "CLEVE:NOW_CORE_PCE_MOM",
  "FISCAL:MTS_BALANCE_M",
  "FISCAL:AUCTION_10Y_INDIRECT_PCT",
  "FISCAL:AUCTION_10Y_DEALER_PCT",
  "FISCAL:AUCTION_30Y_INDIRECT_PCT",
  "ECB:EXCESS_LIQ",
  "ECB:YC_10Y_AAA",
  "ECB:BTP_10Y",
  "ECB:BUND_10Y",
  "ECB:M3_YOY",
  "ECB:HICP_YOY",
  "ECB:HICP_CORE_YOY",
  "GLOBAL:SONIA",
  "GLOBAL:YIELD_10Y_UK",
  "GLOBAL:YIELD_10Y_JP",
  "GLOBAL:BIS_GLI_USD",
  "GLOBAL:BIS_REER_US",
  "GLOBAL:BIS_REER_EU",
  "GLOBAL:BIS_REER_JP",
  "GLOBAL:BIS_REER_CN",
  "GLOBAL:BIS_CREDIT_GAP_CN",
  "GLOBAL:BIS_CREDIT_GAP_EU",
  "GLOBAL:BIS_DSR_US",
  "MOF_BOJ:JP_OUTWARD_BONDS",
  "MOF_BOJ:JP_OUTWARD_EQUITIES",
  "MOF_BOJ:BOJ_CALL_RATE",
  "MOF_BOJ:BOJ_MONETARY_BASE_YOY",
  "TIC:UST_HOLDINGS_TOTAL",
  "TIC:UST_HOLDINGS_JAPAN",
  "TIC:UST_HOLDINGS_CHINA",
  "TIC:UST_NET_OFFICIAL",
  "TIC:UST_NET_PRIVATE",
  "IMF:COFER_USD_SHARE",
  "IMF:COFER_EUR_SHARE",
  "IMF:IRFCL_GOLD_TONNES_CN",
  "IMF:IRFCL_GOLD_TONNES_IN",
  "IMF:IRFCL_GOLD_TONNES_PL"
]

export function orderMacroCalendarUpcomingFirst<
  T extends { readonly recordTs: string }
>(rows: readonly T[], nowIso: string): T[] {
  const nowMs = Date.parse(nowIso)
  const effectiveNowMs = Number.isFinite(nowMs) ? nowMs : Date.now()
  const upcoming: T[] = []
  const past: T[] = []
  for (const row of rows) {
    const tsMs = Date.parse(row.recordTs)
    const isUpcoming = Number.isFinite(tsMs) ? tsMs >= effectiveNowMs : row.recordTs >= nowIso.slice(0, 10)
    if (isUpcoming) {
      upcoming.push(row)
    } else {
      past.push(row)
    }
  }
  upcoming.sort((a, b) => a.recordTs.localeCompare(b.recordTs))
  past.sort((a, b) => b.recordTs.localeCompare(a.recordTs))
  return [...upcoming, ...past]
}

function loadWatchMacroUncached() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const nowMs = Date.now()
    const nowIso = new Date(nowMs).toISOString()
    const calFloorIso = new Date(nowMs - 14 * 86_400_000).toISOString().slice(0, 10)
    const calCeilIso = `${new Date(nowMs + 45 * 86_400_000).toISOString().slice(0, 10)}T23:59:59Z`
    const keys = [
      "regime",
      "curve",
      "liquidity",
      "volterm",
      "fedwatch",
      "macro:deep_bundles",
      "macro:daily_pulse",
      "macro:morning_digest",
      "calendar:upcoming",
      "lineage:pillar:A",
      "lineage:pillar:B",
      "lineage:pillar:C",
      "lineage:pillar:D",
      "lineage:pillar:E",
      "lineage:pillar:F"
    ]
    const [snaps, metaRows, somaRaw, fiscalRaw, calendarRaw, earningsCalendarRaw, bundleRows] = yield* Effect.all(
      [
        dbService.query(
          (db) => db.select().from(watchSnapshots).where(inArray(watchSnapshots.key, keys)),
          "macroSnapshots"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSeriesMeta)
              .orderBy(asc(watchSeriesMeta.block), asc(watchSeriesMeta.tier), asc(watchSeriesMeta.seriesId)),
          "macroSeriesMeta"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchDomainRaw)
              .where(eq(watchDomainRaw.domain, "soma"))
              .orderBy(desc(watchDomainRaw.recordTs))
              .limit(160),
          "macroSomaRaw"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchDomainRaw)
              .where(eq(watchDomainRaw.domain, "fiscal"))
              .orderBy(desc(watchDomainRaw.recordTs))
              .limit(160),
          "macroFiscalRaw"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchDomainRaw)
              .where(
                and(
                  eq(watchDomainRaw.domain, "calendar"),
                  ne(watchDomainRaw.subKey, "earnings_calendar"),
                  notLike(watchDomainRaw.subKey, "earnings_calendar:%"),
                  ne(watchDomainRaw.source, "earnings_calendar"),
                  sql`COALESCE(${watchDomainRaw.payloadJson}->>'kind', '') <> 'earnings'`,
                  gte(watchDomainRaw.recordTs, calFloorIso),
                  lte(watchDomainRaw.recordTs, calCeilIso)
                )
              )
              .orderBy(asc(watchDomainRaw.recordTs))
              .limit(240),
          "macroCalendarRaw"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchDomainRaw)
              .where(
                and(
                  eq(watchDomainRaw.domain, "calendar"),
                  or(
                    eq(watchDomainRaw.subKey, "earnings_calendar"),
                    like(watchDomainRaw.subKey, "earnings_calendar:%"),
                    eq(watchDomainRaw.source, "earnings_calendar"),
                    sql`COALESCE(${watchDomainRaw.payloadJson}->>'kind', '') = 'earnings'`
                  ),
                  gte(watchDomainRaw.recordTs, calFloorIso),
                  lte(watchDomainRaw.recordTs, calCeilIso)
                )
              )
              .orderBy(asc(watchDomainRaw.recordTs))
              .limit(120),
          "macroEarningsCalendarRaw"
        ),
        dbService.query(
          (db) =>
            db.execute(sql`
              SELECT series_id, ts, value
              FROM (
                SELECT series_id, ts, value,
                       ROW_NUMBER() OVER (PARTITION BY series_id ORDER BY ts DESC) AS rn
                FROM watch_series_history
                WHERE vintage_ts = 'realtime'
                  AND series_id IN (${sql.join(
                    MACRO_BUNDLE_SERIES.map((id) => sql`${id}`),
                    sql`, `
                  )})
              ) ranked
              WHERE rn <= 120
              ORDER BY series_id ASC, ts ASC
            `),
          "macroSeriesBundles"
        )
      ],
      { concurrency: "unbounded" }
    )
    const byKey = Object.fromEntries(snaps.map((s) => [s.key, s]))
    const pillarLineage: Record<string, unknown> = {}
    for (const blk of ["A", "B", "C", "D", "E", "F"]) {
      pillarLineage[blk] = byKey[`lineage:pillar:${blk}`]?.payloadJson ?? null
    }
    const rawBundleList = extractSqlRows<{
      readonly series_id: string
      readonly ts: string
      readonly value: number
    }>(bundleRows)
    const grouped = new Map<string, [string, number][]>()
    for (const row of rawBundleList) {
      const sid = String(row.series_id)
      const val = Number(row.value)
      if (!Number.isFinite(val)) continue
      const arr = grouped.get(sid) ?? []
      arr.push([String(row.ts), val])
      grouped.set(sid, arr)
    }
    const seriesBundles: Record<
      string,
      {
        readonly latest: { readonly ts: string; readonly value: number } | null
        readonly points: readonly (readonly [string, number])[]
      }
    > = {}
    for (const [sid, pts] of grouped.entries()) {
      const last = pts[pts.length - 1]
      seriesBundles[sid] = {
        latest: last ? { ts: last[0], value: last[1] } : null,
        points: pts
      }
    }
    const baseDeep = (byKey["macro:deep_bundles"]?.payloadJson ?? null) as Record<string, unknown> | null
    const dailyPulseSnap = byKey["macro:daily_pulse"]
    const dailyPulsePayload = (dailyPulseSnap?.payloadJson ?? null) as Record<string, unknown> | null
    const deepSnap = byKey["macro:deep_bundles"]
    const pulseTs = dailyPulseSnap?.asOfUtc ? new Date(dailyPulseSnap.asOfUtc).getTime() : 0
    const deepTs = deepSnap?.asOfUtc ? new Date(deepSnap.asOfUtc).getTime() : 0
    const pulseIsNewer = Boolean(dailyPulseSnap && (!deepSnap || pulseTs >= deepTs))
    const mergedDeep =
      baseDeep || dailyPulsePayload
        ? {
            ...(baseDeep ?? {}),
            ...(pulseIsNewer && dailyPulsePayload?.daily_policy_pulse
              ? { daily_policy_pulse: dailyPulsePayload.daily_policy_pulse }
              : baseDeep?.daily_policy_pulse
                ? {}
                : dailyPulsePayload?.daily_policy_pulse
                  ? { daily_policy_pulse: dailyPulsePayload.daily_policy_pulse }
                  : {}),
            ...(pulseIsNewer && dailyPulsePayload?.daily_liquidity_pulse
              ? { daily_liquidity_pulse: dailyPulsePayload.daily_liquidity_pulse }
              : baseDeep?.daily_liquidity_pulse
                ? {}
                : dailyPulsePayload?.daily_liquidity_pulse
                  ? { daily_liquidity_pulse: dailyPulsePayload.daily_liquidity_pulse }
                  : {})
          }
        : null
    return {
      regime: byKey["regime"]?.payloadJson ?? null,
      curve: byKey["curve"]?.payloadJson ?? null,
      liquidity: byKey["liquidity"]?.payloadJson ?? null,
      volterm: byKey["volterm"]?.payloadJson ?? null,
      fedwatch: byKey["fedwatch"]?.payloadJson ?? null,
      deepBundles: mergedDeep,
      seriesBundles,
      calendar: byKey["calendar:upcoming"]?.payloadJson ?? null,
      morningDigest: byKey["macro:morning_digest"]?.payloadJson ?? null,
      pillarLineage,
      seriesMeta: metaRows,
      raw: {
        soma: somaRaw,
        fiscal: fiscalRaw,
        calendar: orderMacroCalendarUpcomingFirst(calendarRaw, nowIso),
        earningsCalendar: earningsCalendarRaw
      },
      asOfUtc: byKey["regime"]?.asOfUtc ?? null
    }
  })
}

type WatchMacroPayload = Effect.Effect.Success<ReturnType<typeof loadWatchMacroUncached>>
const macroCache = createSingleFlightTtlCache<WatchMacroPayload>(WATCH_READ_CACHE_TTL_MS, "watch_macro")

export function clearWatchMacroCache(): void {
  macroCache.clear()
}

export function getWatchMacro() {
  return macroCache
    .getOrLoad(loadWatchMacroUncached)
    .pipe(
      Effect.map((entry) => entry.value),
      Effect.withSpan("watch.getMacro")
    )
}

export function getWatchPillarLineage(block: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const normalized = block.trim().toUpperCase()
    const [snap] = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchSnapshots)
          .where(eq(watchSnapshots.key, `lineage:pillar:${normalized}`)),
      "pillarLineageSnap"
    )
    const metaRows = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchSeriesMeta)
          .where(eq(watchSeriesMeta.block, normalized))
          .orderBy(asc(watchSeriesMeta.tier), asc(watchSeriesMeta.seriesId)),
      "pillarBlockSeriesMeta"
    )
    return {
      block: normalized,
      asOfUtc: snap?.asOfUtc ?? null,
      lineage: snap?.payloadJson ?? null,
      blockSeries: metaRows
    }
  }).pipe(Effect.withSpan("watch.getPillarLineage"))
}
