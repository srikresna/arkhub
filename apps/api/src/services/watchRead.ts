import { Effect } from "effect"
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm"
import {
  DbService,
  watchDomainRaw,
  watchNewsIntel,
  watchSeriesHistory,
  watchSeriesMeta,
  watchSnapshots,
  watchSyncState,
  watchUserPreferences
} from "@phark/db"
import {
  WATCH_GLOSSARY,
  type WatchDomainName,
  type WatchTimezone,
  type WatchUiMode,
  type WatchUserPreferencesDto
} from "@phark/shared"

const DEFAULT_PREFERENCES: WatchUserPreferencesDto = {
  watchlist: ["XAUUSD", "XAGUSD", "EURUSD", "BTCUSD", "ETHUSD", "CL1"],
  cfdOffsets: {},
  uiMode: "beginner",
  timezone: "WIB",
  layout: {}
}

export function roundPrice(value: number, reference: number): number {
  const decimals = Math.abs(reference) < 20 ? 5 : Math.abs(reference) < 500 ? 3 : 2
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

export function getUserWatchPreferences(userId: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const [row] = yield* dbService.query(
      (db) => db.select().from(watchUserPreferences).where(eq(watchUserPreferences.userId, userId)),
      "getWatchUserPreferences"
    )
    if (!row) {
      return DEFAULT_PREFERENCES
    }
    return {
      watchlist: Array.isArray(row.watchlistJson) ? row.watchlistJson : DEFAULT_PREFERENCES.watchlist,
      cfdOffsets: row.cfdOffsetsJson ?? {},
      uiMode: row.uiMode ?? "beginner",
      timezone: row.timezone ?? "WIB",
      layout: row.layoutJson ?? {}
    } satisfies WatchUserPreferencesDto
  }).pipe(Effect.withSpan("watch.getUserPreferences"))
}

export function upsertUserWatchPreferences(
  userId: string,
  patch: Partial<{
    readonly watchlist: readonly string[]
    readonly cfdOffsets: Readonly<Record<string, number>>
    readonly uiMode: WatchUiMode
    readonly timezone: WatchTimezone
    readonly layout: Record<string, unknown>
  }>
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const current = yield* getUserWatchPreferences(userId)
    const next: WatchUserPreferencesDto = {
      watchlist: patch.watchlist
        ? Array.from(new Set(patch.watchlist.map((s) => s.trim().toUpperCase()).filter(Boolean)))
        : current.watchlist,
      cfdOffsets: patch.cfdOffsets ? { ...patch.cfdOffsets } : current.cfdOffsets,
      uiMode: patch.uiMode ?? current.uiMode,
      timezone: patch.timezone ?? current.timezone,
      layout: patch.layout ? { ...patch.layout } : current.layout
    }
    const now = new Date()
    yield* dbService.query(
      (db) =>
        db
          .insert(watchUserPreferences)
          .values({
            userId,
            watchlistJson: [...next.watchlist],
            cfdOffsetsJson: { ...next.cfdOffsets },
            uiMode: next.uiMode,
            timezone: next.timezone,
            layoutJson: next.layout,
            updatedAt: now
          })
          .onConflictDoUpdate({
            target: watchUserPreferences.userId,
            set: {
              watchlistJson: [...next.watchlist],
              cfdOffsetsJson: { ...next.cfdOffsets },
              uiMode: next.uiMode,
              timezone: next.timezone,
              layoutJson: next.layout,
              updatedAt: now
            }
          }),
      "upsertWatchUserPreferences"
    )
    return next
  }).pipe(Effect.withSpan("watch.upsertUserPreferences"))
}

export function getWatchBootstrap(userId: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const [preferences, snapshots, syncStates] = yield* Effect.all(
      [
        getUserWatchPreferences(userId),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSnapshots)
              .where(
                inArray(watchSnapshots.key, [
                  "regime",
                  "system:status",
                  "sentiment:radars",
                  "assets:impact",
                  "macro:morning_digest"
                ])
              ),
          "bootstrapWatchSnapshots"
        ),
        dbService.query(
          (db) => db.select().from(watchSyncState).orderBy(asc(watchSyncState.streamKey)),
          "bootstrapWatchSyncState"
        )
      ],
      { concurrency: "unbounded" }
    )
    const byKey = Object.fromEntries(snapshots.map((s) => [s.key, s]))
    return {
      preferences,
      regime: byKey["regime"]?.payloadJson ?? null,
      regimeAsOfUtc: byKey["regime"]?.asOfUtc ?? null,
      systemStatus: byKey["system:status"]?.payloadJson ?? null,
      sentimentRadars: byKey["sentiment:radars"]?.payloadJson ?? null,
      impact: byKey["assets:impact"]?.payloadJson ?? null,
      impactAsOfUtc: byKey["assets:impact"]?.asOfUtc ?? null,
      morningDigest: byKey["macro:morning_digest"]?.payloadJson ?? null,
      morningDigestAsOfUtc: byKey["macro:morning_digest"]?.asOfUtc ?? null,
      syncStates,
      glossary: WATCH_GLOSSARY
    }
  }).pipe(Effect.withSpan("watch.getBootstrap"))
}

export function getWatchImpact() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const snaps = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchSnapshots)
          .where(
            inArray(watchSnapshots.key, [
              "assets:impact",
              "regime",
              "sentiment:radars",
              "macro:morning_digest"
            ])
          ),
      "impactSnapshots"
    )
    const byKey = Object.fromEntries(snaps.map((s) => [s.key, s]))
    return {
      impact: byKey["assets:impact"]?.payloadJson ?? null,
      asOfUtc: byKey["assets:impact"]?.asOfUtc ?? byKey["regime"]?.asOfUtc ?? null,
      regime: byKey["regime"]?.payloadJson ?? null,
      sentimentRadars: byKey["sentiment:radars"]?.payloadJson ?? null,
      morningDigest: byKey["macro:morning_digest"]?.payloadJson ?? null
    }
  }).pipe(Effect.withSpan("watch.getImpact"))
}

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
  "LME:CA_STOCKS"
]

export function getWatchMacro() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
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
    const [snaps, metaRows, somaRaw, fiscalRaw, calendarRaw, bundleRows] = yield* Effect.all(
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
              .where(eq(watchDomainRaw.domain, "calendar"))
              .orderBy(desc(watchDomainRaw.recordTs))
              .limit(160),
          "macroCalendarRaw"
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
    const rawBundleList = Array.isArray(bundleRows)
      ? (bundleRows as unknown as readonly {
          readonly series_id: string
          readonly ts: string
          readonly value: number
        }[])
      : (((bundleRows as unknown as {
          readonly rows?: readonly {
            readonly series_id: string
            readonly ts: string
            readonly value: number
          }[]
        }).rows ?? []) as readonly {
          readonly series_id: string
          readonly ts: string
          readonly value: number
        }[])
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
        calendar: calendarRaw
      },
      asOfUtc: byKey["regime"]?.asOfUtc ?? null
    }
  }).pipe(Effect.withSpan("watch.getMacro"))
}

export function getWatchSeriesHistory(seriesId: string, limit: number, vintage: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const safeLimit = Math.max(10, Math.min(2000, limit))
    const [[meta], rows, vintages] = yield* Effect.all(
      [
        dbService.query(
          (db) => db.select().from(watchSeriesMeta).where(eq(watchSeriesMeta.seriesId, seriesId)),
          "seriesMetaSingle"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSeriesHistory)
              .where(
                and(
                  eq(watchSeriesHistory.seriesId, seriesId),
                  eq(watchSeriesHistory.vintageTs, vintage)
                )
              )
              .orderBy(desc(watchSeriesHistory.ts))
              .limit(safeLimit),
          "seriesHistoryPoints"
        ),
        dbService.query(
          (db) =>
            db
              .selectDistinct({ vintageTs: watchSeriesHistory.vintageTs })
              .from(watchSeriesHistory)
              .where(eq(watchSeriesHistory.seriesId, seriesId))
              .orderBy(desc(watchSeriesHistory.vintageTs))
              .limit(20),
          "seriesVintages"
        )
      ],
      { concurrency: "unbounded" }
    )
    return {
      seriesId,
      vintage,
      availableVintages: vintages.map((v) => v.vintageTs),
      meta: meta ?? null,
      points: [...rows].reverse()
    }
  }).pipe(Effect.withSpan("watch.getSeriesHistory"))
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

export function getWatchFlowDomain(
  domain: WatchDomainName,
  entityKey: string | undefined,
  limit: number
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const safeLimit = Math.max(20, Math.min(2000, limit))
    const summaryKeyMap: Partial<Record<WatchDomainName, string>> = {
      cot: "cot",
      futures_flow: "futures_flow:matrix",
      finra: "finra:summary",
      etf_flows: "etf_flows:summary",
      crypto_deriv: "crypto_deriv:summary",
      insider: "insider:recent"
    }
    const summaryKey = summaryKeyMap[domain]

    const summaryRows = summaryKey
      ? yield* dbService.query(
          (db) => db.select().from(watchSnapshots).where(eq(watchSnapshots.key, summaryKey)),
          "flowSummarySnap"
        )
      : []

    const rankedFinraSymbols: string[] = []
    if (domain === "finra") {
      const payload = summaryRows[0]?.payloadJson as { readonly rows?: readonly unknown[] } | null | undefined
      const rows = Array.isArray(payload?.rows) ? payload.rows : []
      const seen = new Set<string>()
      for (const item of rows) {
        if (item && typeof item === "object") {
          const sym = (item as { readonly symbol?: unknown }).symbol
          if (typeof sym === "string" && sym.trim() && !seen.has(sym)) {
            seen.add(sym)
            rankedFinraSymbols.push(sym)
          }
        }
      }
    }

    const useRankedFinra = domain === "finra" && rankedFinraSymbols.length > 0
    const availableEntities = useRankedFinra
      ? entityKey && !rankedFinraSymbols.includes(entityKey)
        ? [entityKey, ...rankedFinraSymbols]
        : rankedFinraSymbols
      : (
          yield* dbService.query(
            (db) =>
              db
                .selectDistinct({ entityKey: watchDomainRaw.entityKey })
                .from(watchDomainRaw)
                .where(eq(watchDomainRaw.domain, domain))
                .orderBy(asc(watchDomainRaw.entityKey)),
            "flowDomainEntities"
          )
        ).map((e) => e.entityKey)

    const effectiveEntity =
      entityKey ||
      (useRankedFinra
        ? rankedFinraSymbols[0]
        : domain === "cot" && availableEntities.length > 0
          ? availableEntities[0]
          : undefined)

    const rawRows = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchDomainRaw)
          .where(
            effectiveEntity
              ? and(
                  eq(watchDomainRaw.domain, domain),
                  eq(watchDomainRaw.entityKey, effectiveEntity)
                )
              : eq(watchDomainRaw.domain, domain)
          )
          .orderBy(desc(watchDomainRaw.recordTs), asc(watchDomainRaw.subKey))
          .limit(safeLimit),
      "flowDomainRawRows"
    )

    return {
      domain,
      entityKey: effectiveEntity ?? null,
      availableEntities,
      summary: summaryRows[0]?.payloadJson ?? null,
      summaryAsOfUtc: summaryRows[0]?.asOfUtc ?? null,
      rawCount: rawRows.length,
      rawRows
    }
  }).pipe(Effect.withSpan("watch.getFlowDomain"))
}

export function getWatchNewsIntel(asset: string | undefined, limit: number) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const safeLimit = Math.max(10, Math.min(300, limit))
    const assetUpper = asset?.trim().toUpperCase()

    const [snaps, articles] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSnapshots)
              .where(inArray(watchSnapshots.key, ["sentiment:radars", "news:velocity"])),
          "newsSnapshots"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchNewsIntel)
              .where(
                assetUpper
                  ? sql`${watchNewsIntel.assetsJson} @> ${JSON.stringify([assetUpper])}::jsonb`
                  : undefined
              )
              .orderBy(desc(watchNewsIntel.publishedAt))
              .limit(safeLimit),
          "newsIntelArticles"
        )
      ],
      { concurrency: "unbounded" }
    )
    const byKey = Object.fromEntries(snaps.map((s) => [s.key, s]))
    return {
      radars: byKey["sentiment:radars"]?.payloadJson ?? null,
      velocity: byKey["news:velocity"]?.payloadJson ?? null,
      asOfUtc: byKey["sentiment:radars"]?.asOfUtc ?? null,
      articles
    }
  }).pipe(Effect.withSpan("watch.getNewsIntel"))
}

export function getWatchAudit() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const [snaps, syncStates] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSnapshots)
              .where(inArray(watchSnapshots.key, ["system:status", "alerts:recent"])),
          "auditSnapshots"
        ),
        dbService.query(
          (db) => db.select().from(watchSyncState).orderBy(asc(watchSyncState.streamKey)),
          "auditSyncStates"
        )
      ],
      { concurrency: "unbounded" }
    )
    const byKey = Object.fromEntries(snaps.map((s) => [s.key, s]))
    return {
      systemStatus: byKey["system:status"]?.payloadJson ?? null,
      alerts: byKey["alerts:recent"]?.payloadJson ?? null,
      syncStates
    }
  }).pipe(Effect.withSpan("watch.getAudit"))
}

export function getWatchResearch() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const snaps = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchSnapshots)
          .where(
            inArray(watchSnapshots.key, [
              "research:models",
              "research:calibration",
              "research:governance"
            ])
          ),
      "researchSnapshots"
    )
    const byKey = Object.fromEntries(snaps.map((s) => [s.key, s]))
    return {
      models: byKey["research:models"]?.payloadJson ?? null,
      calibration: byKey["research:calibration"]?.payloadJson ?? null,
      governance: byKey["research:governance"]?.payloadJson ?? null,
      asOfUtc:
        byKey["research:models"]?.asOfUtc ??
        byKey["research:calibration"]?.asOfUtc ??
        byKey["research:governance"]?.asOfUtc ??
        null,
      glossary: WATCH_GLOSSARY
    }
  }).pipe(Effect.withSpan("watch.getResearch"))
}
