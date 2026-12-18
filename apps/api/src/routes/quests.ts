import { readFile } from "node:fs/promises"
import { Elysia, t } from "elysia"
import { Effect, Option, Redacted } from "effect"
import { DbService } from "@phark/db"
import {
  computeCalibrationBins,
  evaluateQuestAttempt,
  toDayKey,
  validateSniperTicket,
  type GamificationQuestStats,
  type QuestAction,
  type QuestOrderType,
  type QuestSourceSurface,
  type QuestStatus,
  type SniperTicketInput
} from "@phark/shared"
import { resolveAuthContext } from "../middleware/session"
import { extractClientIp } from "../middleware/rateLimit"
import { appRuntime } from "../runtime"
import { AppConfigService } from "../services/config"
import { invalidateGamificationCaches, syncUserMilestonesEffect } from "../services/gamification"
import {
  GUEST_CLAIM_TTL_MS,
  buildEmbedFrameAncestorsCsp,
  createGuestAttemptViewToken,
  hashClientIp,
  hashTokenSha256,
  signGuestClaimToken,
  verifyGuestAttemptViewToken,
  verifyGuestClaimToken,
  verifyTelegramInitData,
  verifyTurnstileIfConfigured
} from "../services/questSecurity"
import {
  buildPublicQuestPayload,
  buildUnmaskPayload,
  computeQuestCohortStats,
  computeQuestLeaderboardAndRank,
  createPgQuestRepository,
  isReservedQuestSlug,
  type QuestAttemptRecord,
  type QuestRepository,
  type QuestScenarioEmbedPolicy,
  type QuestScenarioMeta,
  type QuestScenarioRecord
} from "../services/questService"

const EMBED_CACHE_TTL_MS = 60_000
const GUEST_HOURLY_CAP = 3
const ALLOWED_FUNNEL_EVENTS = new Set(["view", "start", "register_converted"])
const ALLOWED_SOURCE_SURFACES = new Set<QuestSourceSurface>([
  "web_member",
  "web_public",
  "embed",
  "tma"
])

interface CachedHtmlEntry {
  key: string
  html: string
  cachedAtMs: number
}

let cachedEmbedHtml: CachedHtmlEntry | null = null

export function clearEmbedShellCache(): void {
  cachedEmbedHtml = null
}

function isScenarioClosedForOfficial(
  scenario: { status: QuestStatus; closesAt: Date | null } | null | undefined,
  now: Date
): boolean {
  if (!scenario) return true
  if (scenario.status === "archived") return true
  return Boolean(scenario.closesAt && now.getTime() > new Date(scenario.closesAt).getTime())
}

function canUseQueryAttemptId(
  byId: QuestAttemptRecord | null,
  scenario: { id: string },
  callerUserId: string | null
): byId is QuestAttemptRecord {
  if (!byId || byId.scenarioId !== scenario.id) return false
  return callerUserId !== null && byId.userId === callerUserId
}

async function resolveGuestAttemptByToken(
  attemptToken: string | undefined,
  scenarioId: string,
  secret: string,
  repo: QuestRepository
): Promise<QuestAttemptRecord | null> {
  if (!attemptToken) return null
  const trimmed = attemptToken.trim()
  if (!trimmed) return null
  const verified = verifyGuestAttemptViewToken(trimmed, secret)
  if (!verified.ok || verified.scenarioId !== scenarioId) return null
  const byId = await repo.findAttemptById(verified.attemptId)
  if (!byId || byId.scenarioId !== scenarioId) return null
  return byId
}

async function loadScenarioMetaBySlug(
  repo: QuestRepository,
  slug: string
): Promise<QuestScenarioMeta | null> {
  if (repo.findScenarioMetaBySlug) {
    return repo.findScenarioMetaBySlug(slug)
  }
  const full = await repo.findScenarioBySlug(slug)
  if (!full) return null
  return {
    id: full.id,
    slug: full.slug,
    questNumber: full.questNumber,
    kind: full.kind,
    status: full.status,
    visibility: full.visibility,
    embedEnabled: full.embedEnabled,
    embedAllowedOrigins: full.embedAllowedOrigins,
    title: full.title,
    difficulty: full.difficulty,
    activeDateKey: full.activeDateKey,
    publishedAt: full.publishedAt,
    closesAt: full.closesAt,
    createdAt: full.createdAt,
    updatedAt: full.updatedAt
  }
}

async function loadScenarioMetaById(
  repo: QuestRepository,
  id: string
): Promise<QuestScenarioMeta | null> {
  if (repo.findScenarioMetaById) {
    return repo.findScenarioMetaById(id)
  }
  const full = await repo.findScenarioById(id)
  if (!full) return null
  return {
    id: full.id,
    slug: full.slug,
    questNumber: full.questNumber,
    kind: full.kind,
    status: full.status,
    visibility: full.visibility,
    embedEnabled: full.embedEnabled,
    embedAllowedOrigins: full.embedAllowedOrigins,
    title: full.title,
    difficulty: full.difficulty,
    activeDateKey: full.activeDateKey,
    publishedAt: full.publishedAt,
    closesAt: full.closesAt,
    createdAt: full.createdAt,
    updatedAt: full.updatedAt
  }
}

export interface QuestCaller {
  userId: string | null
  handle: string | null
  authMethod: "session" | "tma" | "guest"
  telegramUserId?: string | null
}

export interface CreateQuestRoutesOptions {
  repo?: QuestRepository
  secret?: string
  turnstileSecret?: string | null
  telegramBotToken?: string | null
  resolveSessionUser?: (
    headers: Headers
  ) => Promise<{ userId: string; handle: string } | null>
  loadEmbedShellHtml?: () => Promise<string>
  verifyTurnstile?: (
    token: string | null | undefined,
    ip: string,
    secret: string | null
  ) => Promise<boolean>
}

function isPgUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false
  const record = err as { code?: unknown; cause?: { code?: unknown } }
  return record.code === "23505" || record.cause?.code === "23505"
}

function sanitizeAttemptForResponse(attempt: QuestAttemptRecord) {
  return {
    id: attempt.id,
    scenarioId: attempt.scenarioId,
    userId: attempt.userId,
    claimedAt: attempt.claimedAt,
    isVerifiedOfficial: attempt.isVerifiedOfficial,
    sourceSurface: attempt.sourceSurface,
    embedHost: attempt.embedHost,
    action: attempt.action,
    orderType: attempt.orderType,
    entryPriceRebased: attempt.entryPriceRebased,
    slPriceRebased: attempt.slPriceRebased,
    tpPriceRebased: attempt.tpPriceRebased,
    plannedRr: attempt.plannedRr,
    confidencePct: attempt.confidencePct,
    playbookTag: attempt.playbookTag,
    invalidationNote: attempt.invalidationNote,
    timeframesViewed: attempt.timeframesViewed,
    outcome: attempt.outcome,
    simulatedR: attempt.simulatedR,
    maeR: attempt.maeR,
    mfeR: attempt.mfeR,
    brierScore: attempt.brierScore,
    processScore: attempt.processScore,
    calibrationScore: attempt.calibrationScore,
    outcomeScore: attempt.outcomeScore,
    compositeScore: attempt.compositeScore,
    questPhiPoints: attempt.questPhiPoints,
    createdAt: attempt.createdAt
  }
}

function sanitizeEmbedHost(raw: unknown): string | null {
  if (typeof raw !== "string") return null
  const trimmed = raw.trim().toLowerCase()
  if (!trimmed) return null
  try {
    const parsed = trimmed.includes("://") ? new URL(trimmed) : new URL(`https://${trimmed}`)
    return parsed.hostname.slice(0, 128) || null
  } catch {
    const cleaned = trimmed.replace(/[^a-z0-9.-]/g, "").slice(0, 128)
    return cleaned || null
  }
}

function sanitizeShortText(raw: unknown, maxLen: number): string | null {
  if (typeof raw !== "string") return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  return trimmed.slice(0, maxLen)
}

function buildRevealForAttempt(attempt: QuestAttemptRecord, scenario: QuestScenarioRecord) {
  let fillBarTs: number | null = null
  let exitBarTs: number | null = null
  let fillPriceRebased: number | null = null
  let exitPriceRebased: number | null = null

  try {
    const recomputed = evaluateQuestAttempt(
      {
        action: attempt.action,
        orderType: attempt.orderType,
        entryPriceRebased: attempt.entryPriceRebased,
        slPriceRebased: attempt.slPriceRebased,
        tpPriceRebased: attempt.tpPriceRebased,
        confidencePct: attempt.confidencePct,
        playbookTag: attempt.playbookTag,
        invalidationNote: attempt.invalidationNote,
        timeframesViewed: attempt.timeframesViewed
      },
      scenario.blindPayload,
      scenario.sealedPayload
    )
    fillBarTs = recomputed.fillBarTs
    exitBarTs = recomputed.exitBarTs
    fillPriceRebased = recomputed.fillPriceRebased
    exitPriceRebased = recomputed.exitPriceRebased
  } catch {
    fillBarTs = null
    exitBarTs = null
  }

  return {
    futureLtfBars: scenario.sealedPayload.futureLtfBars,
    fillBarTs,
    exitBarTs,
    fillPriceRebased,
    exitPriceRebased,
    unmask: buildUnmaskPayload(scenario.sealedPayload)
  }
}

function defaultLoadEmbedShellHtml(webUrl: string): Promise<string> {
  const distPath = process.env.WEB_DIST_INDEX_PATH?.trim()
  const internalUrl = process.env.WEB_INTERNAL_URL?.trim()
  const fetchBaseUrl = internalUrl || webUrl
  const cacheKey = distPath ? `file:${distPath}` : `url:${fetchBaseUrl}`
  const now = Date.now()
  if (
    cachedEmbedHtml &&
    cachedEmbedHtml.key === cacheKey &&
    now - cachedEmbedHtml.cachedAtMs < EMBED_CACHE_TTL_MS
  ) {
    return Promise.resolve(cachedEmbedHtml.html)
  }

  const loader = distPath
    ? readFile(distPath, "utf8")
    : fetch(`${fetchBaseUrl.replace(/\/+$/, "")}/`, {
        headers: { accept: "text/html" },
        signal: AbortSignal.timeout(5_000)
      }).then(async (res) => {
        if (!res.ok) {
          throw new Error(`Failed to fetch SPA shell HTML (${res.status})`)
        }
        return res.text()
      })

  return loader.then((html) => {
    cachedEmbedHtml = {
      key: cacheKey,
      html,
      cachedAtMs: Date.now()
    }
    return html
  })
}

async function resolveDefaultRuntimeDeps() {
  return appRuntime.runPromise(
    Effect.gen(function* () {
      const dbService = yield* DbService
      const config = yield* AppConfigService
      return { db: dbService.db, config }
    })
  )
}

export function createQuestRoutes(options: CreateQuestRoutesOptions = {}) {
  let cachedDefaultRepo: QuestRepository | null = null

  async function getRuntimeContext() {
    if (options.repo) {
      return {
        repo: options.repo,
        secret: options.secret ?? "phark-quest-test-secret-32-chars-minimum",
        turnstileSecret: options.turnstileSecret ?? null,
        telegramBotToken: options.telegramBotToken ?? null,
        webUrl: "http://localhost:5173"
      }
    }

    const { db, config } = await resolveDefaultRuntimeDeps()
    if (!cachedDefaultRepo) {
      cachedDefaultRepo = createPgQuestRepository({
        db,
        onOfficialAttemptRecorded: async (userId: string) => {
          invalidateGamificationCaches()
          await appRuntime
            .runPromise(
              syncUserMilestonesEffect(userId).pipe(Effect.catchAll(() => Effect.void))
            )
            .catch(() => undefined)
        },
        loadUserQuestStats: async (userId: string): Promise<GamificationQuestStats> => {
          const result = await appRuntime.runPromise(
            syncUserMilestonesEffect(userId, {
              enqueueNotification: false,
              readOnly: true
            })
          )
          return (
            result?.summary.questStats ?? {
              totalCompleted: 0,
              questStreak: 0,
              longestQuestStreak: 0,
              streakFreezesAvailable: 0,
              rolling20Brier: null,
              avgProcessScore: null,
              todayDailyQuestDone: false
            }
          )
        }
      })
    }

    return {
      repo: cachedDefaultRepo,
      secret: options.secret ?? Redacted.value(config.betterAuthSecret),
      turnstileSecret:
        options.turnstileSecret !== undefined
          ? options.turnstileSecret
          : Option.isSome(config.turnstileSecretKey)
            ? Redacted.value(config.turnstileSecretKey.value)
            : null,
      telegramBotToken:
        options.telegramBotToken !== undefined
          ? options.telegramBotToken
          : Option.isSome(config.telegramBotToken)
            ? Redacted.value(config.telegramBotToken.value)
            : null,
      webUrl: config.webUrl
    }
  }

  async function resolveSessionUser(
    headers: Headers
  ): Promise<{ userId: string; handle: string } | null> {
    if (options.resolveSessionUser) {
      return options.resolveSessionUser(headers)
    }
    const ctx = await appRuntime
      .runPromise(
        resolveAuthContext(headers).pipe(Effect.catchAll(() => Effect.succeed(null)))
      )
      .catch(() => null)
    if (!ctx) return null
    return {
      userId: ctx.user.id,
      handle: ctx.user.discordUsername || ctx.user.telegramUsername || ctx.user.name
    }
  }

  async function resolveCaller(
    headers: Headers,
    repo: QuestRepository,
    telegramBotToken: string | null
  ): Promise<QuestCaller> {
    const sessionUser = await resolveSessionUser(headers)
    if (sessionUser) {
      return {
        userId: sessionUser.userId,
        handle: sessionUser.handle,
        authMethod: "session"
      }
    }

    const authHeader = headers.get("authorization")?.trim() ?? ""
    if (authHeader.toLowerCase().startsWith("tma ")) {
      const rawInitData = authHeader.slice(4).trim()
      if (rawInitData && telegramBotToken) {
        const verified = verifyTelegramInitData(rawInitData, telegramBotToken)
        if (verified.ok) {
          const linked = await repo.findUserByTelegramId(verified.telegramUserId)
          if (linked) {
            return {
              userId: linked.id,
              handle: linked.handle,
              authMethod: "tma",
              telegramUserId: verified.telegramUserId
            }
          }
          return {
            userId: null,
            handle: verified.username,
            authMethod: "tma",
            telegramUserId: verified.telegramUserId
          }
        }
      }
    }

    return {
      userId: null,
      handle: null,
      authMethod: "guest"
    }
  }

  const runTurnstileCheck = options.verifyTurnstile ?? verifyTurnstileIfConfigured

  return new Elysia({ name: "phark.routes.quests" })
    .get("/api/quests/public", async ({ request }) => {
      const { repo, telegramBotToken } = await getRuntimeContext()
      const caller = await resolveCaller(request.headers, repo, telegramBotToken)
      const scenarios = await repo.listPublicScenarios()
      const scenarioIds = scenarios.map((s) => s.id)
      const [countsMap, userAttemptsMap] = await Promise.all([
        repo.countAttemptsByScenario(scenarioIds),
        caller.userId
          ? repo.findUserAttemptsForScenarios(caller.userId, scenarioIds)
          : Promise.resolve(new Map<string, QuestAttemptRecord>())
      ])

      const todayDateKey = toDayKey(new Date())
      const mapItem = (s: (typeof scenarios)[number]) => {
        const userAtt = userAttemptsMap.get(s.id) ?? null
        return {
          id: s.id,
          slug: s.slug,
          questNumber: s.questNumber,
          kind: s.kind,
          status: s.status,
          visibility: s.visibility,
          embedEnabled: s.embedEnabled,
          title: s.title,
          difficulty: s.difficulty,
          activeDateKey: s.activeDateKey,
          publishedAt: s.publishedAt,
          closesAt: s.closesAt,
          sessionLabel: s.sessionLabel ?? s.blindPayload?.sessionLabel ?? "",
          htfTf: s.htfTf ?? s.blindPayload?.htfTf ?? "",
          mtfTf: s.mtfTf ?? s.blindPayload?.mtfTf ?? "",
          ltfTf: s.ltfTf ?? s.blindPayload?.ltfTf ?? "",
          participantCount: countsMap.get(s.id) ?? 0,
          userCompleted: Boolean(userAtt),
          userAttempt: userAtt
            ? {
                id: userAtt.id,
                action: userAtt.action,
                outcome: userAtt.outcome,
                simulatedR: userAtt.simulatedR,
                compositeScore: userAtt.compositeScore,
                questPhiPoints: userAtt.questPhiPoints,
                createdAt: userAtt.createdAt
              }
            : null
        }
      }

      const dailies = scenarios
        .filter((s) => s.kind === "daily")
        .sort((a, b) => {
          const dkA = a.activeDateKey ?? ""
          const dkB = b.activeDateKey ?? ""
          if (dkB !== dkA) return dkB.localeCompare(dkA)
          return (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0)
        })

      const activeDaily =
        dailies.find((d) => d.status === "published" && d.activeDateKey === todayDateKey) ??
        dailies.find((d) => d.status === "published") ??
        dailies[0] ??
        null

      const pastDailies = dailies
        .filter((d) => !activeDaily || d.id !== activeDaily.id)
        .slice(0, 14)
        .map(mapItem)

      const campaigns = scenarios
        .filter((s) => s.kind === "campaign" && s.status === "published")
        .sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0))
        .map(mapItem)

      return {
        todayDateKey,
        daily: activeDaily ? mapItem(activeDaily) : null,
        campaigns,
        pastDailies
      }
    })
    .get("/api/quests/me/calibration", async ({ request, set }) => {
      const { repo, telegramBotToken } = await getRuntimeContext()
      const caller = await resolveCaller(request.headers, repo, telegramBotToken)
      if (!caller.userId) {
        set.status = 401
        return { error: "Authentication required", code: "UnauthorizedError" }
      }

      const [recentRows, questStats] = await Promise.all([
        repo.listUserRecentAttemptsWithScenarios(caller.userId, 30),
        repo.loadUserQuestStats(caller.userId)
      ])

      const calibrationInputs = recentRows.map(({ attempt }) => ({
        confidencePct: attempt.confidencePct,
        brierScore: attempt.brierScore,
        hit:
          attempt.brierScore === null
            ? null
            : attempt.action === "no_trade"
              ? attempt.outcome === "no_trade_good"
              : attempt.simulatedR > 0
      }))
      const calibrationBins = computeCalibrationBins(calibrationInputs)

      const chronologicalBrier = [...recentRows]
        .filter(({ attempt }) => attempt.brierScore !== null)
        .sort(
          (a, b) =>
            (a.attempt.claimedAt ?? a.attempt.createdAt).getTime() -
            (b.attempt.claimedAt ?? b.attempt.createdAt).getTime()
        )

      const brierTrend: {
        attemptId: string
        slug: string
        title: string
        effectiveAt: Date
        brierScore: number
        rollingBrier: number
      }[] = []
      let runningSum = 0
      for (let i = 0; i < chronologicalBrier.length; i++) {
        const entry = chronologicalBrier[i]!
        const brier = entry.attempt.brierScore!
        runningSum += brier
        brierTrend.push({
          attemptId: entry.attempt.id,
          slug: entry.scenario.slug,
          title: entry.scenario.title,
          effectiveAt: entry.attempt.claimedAt ?? entry.attempt.createdAt,
          brierScore: brier,
          rollingBrier: Number((runningSum / (i + 1)).toFixed(4))
        })
      }

      const regimeBuckets = new Map<
        string,
        { count: number; rSum: number; positiveCount: number; compositeSum: number }
      >()

      const recentAttempts = recentRows.map(({ attempt, scenario }) => {
        const regimeTag = scenario.regimeTag
        const bucket = regimeBuckets.get(regimeTag) ?? {
          count: 0,
          rSum: 0,
          positiveCount: 0,
          compositeSum: 0
        }
        bucket.count += 1
        bucket.rSum += attempt.simulatedR
        const isPositive =
          attempt.outcome === "tp" ||
          attempt.outcome === "no_trade_good" ||
          (attempt.outcome === "expired" && attempt.simulatedR > 0)
        if (isPositive) bucket.positiveCount += 1
        bucket.compositeSum += attempt.compositeScore
        regimeBuckets.set(regimeTag, bucket)

        return {
          ...sanitizeAttemptForResponse(attempt),
          slug: scenario.slug,
          title: scenario.title,
          kind: scenario.kind,
          activeDateKey: scenario.activeDateKey,
          symbol: scenario.symbol,
          assetClass: scenario.assetClass,
          regimeTag,
          optimalRegime: scenario.optimalRegime
        }
      })

      const perRegime = Array.from(regimeBuckets.entries())
        .map(([regimeTag, b]) => ({
          regimeTag,
          count: b.count,
          avgR: Number((b.rSum / b.count).toFixed(2)),
          winRatePct: Number(((b.positiveCount / b.count) * 100).toFixed(1)),
          avgCompositeScore: Number((b.compositeSum / b.count).toFixed(1))
        }))
        .sort((a, b) => b.count - a.count)

      return {
        calibrationBins,
        brierTrend,
        questStats,
        recentAttempts,
        perRegime
      }
    })
    .post("/api/quests/claim", async ({ request, body, set }) => {
      const { repo, secret } = await getRuntimeContext()
      const sessionUser = await resolveSessionUser(request.headers)
      if (!sessionUser) {
        set.status = 401
        return { error: "Authentication required", code: "UnauthorizedError" }
      }

      const payload = body as { guestClaimToken?: unknown } | null
      const rawToken =
        typeof payload?.guestClaimToken === "string" ? payload.guestClaimToken.trim() : ""
      if (!rawToken) {
        set.status = 400
        return { error: "guestClaimToken is required", code: "ValidationError" }
      }

      const now = new Date()
      const verified = verifyGuestClaimToken(rawToken, secret, now.getTime())
      if (!verified.ok) {
        set.status = 400
        return {
          error:
            verified.reason === "expired"
              ? "Guest claim token has expired"
              : "Invalid guest claim token",
          code: "ValidationError"
        }
      }

      const tokenHash = hashTokenSha256(rawToken)
      const existingAttempt = await repo.findAttemptById(verified.attemptId)
      if (!existingAttempt || existingAttempt.scenarioId !== verified.scenarioId) {
        set.status = 404
        return { error: "Quest attempt not found", code: "NotFoundError" }
      }

      if (existingAttempt.userId !== null || existingAttempt.guestClaimTokenHash !== tokenHash) {
        set.status = 409
        return { error: "Guest claim token has already been used", code: "ConflictError" }
      }

      if (
        existingAttempt.guestClaimExpiresAt &&
        existingAttempt.guestClaimExpiresAt.getTime() < now.getTime()
      ) {
        set.status = 400
        return { error: "Guest claim token has expired", code: "ValidationError" }
      }

      const priorUserAttempt = await repo.findUserAttemptForScenario(
        sessionUser.userId,
        existingAttempt.scenarioId
      )
      if (priorUserAttempt) {
        set.status = 409
        return {
          error: "You already have an attempt on this quest",
          code: "ConflictError"
        }
      }

      const [scenario, isCuratorSpoiled] = await Promise.all([
        loadScenarioMetaById(repo, existingAttempt.scenarioId),
        repo.hasCuratorViewedScenario(existingAttempt.scenarioId, sessionUser.userId)
      ])
      const isClosed = isScenarioClosedForOfficial(scenario, now)
      const isVerifiedOfficial = !isCuratorSpoiled && !isClosed
      const nextQuestPhiPoints = isVerifiedOfficial ? existingAttempt.questPhiPoints : 0

      let claimed: QuestAttemptRecord | null = null
      try {
        claimed = await repo.claimGuestAttempt({
          attemptId: existingAttempt.id,
          userId: sessionUser.userId,
          tokenHash,
          claimedAt: now,
          isVerifiedOfficial,
          questPhiPoints: nextQuestPhiPoints
        })
      } catch (err) {
        if (isPgUniqueViolation(err)) {
          set.status = 409
          return {
            error: "You already have an attempt on this quest",
            code: "ConflictError"
          }
        }
        throw err
      }

      if (!claimed) {
        set.status = 409
        return { error: "Guest claim token has already been used", code: "ConflictError" }
      }

      await repo.insertFunnelEvent({
        id: crypto.randomUUID(),
        scenarioId: claimed.scenarioId,
        eventType: "claim",
        sourceSurface: claimed.sourceSurface,
        embedHost: claimed.embedHost,
        utmSource: null,
        createdAt: now
      })

      if (isVerifiedOfficial) {
        await repo.onOfficialAttemptRecorded(sessionUser.userId)
      }

      return {
        claimed: true,
        isVerifiedOfficial,
        isCuratorSpoiled,
        attempt: sanitizeAttemptForResponse(claimed)
      }
    })
    .post(
      "/api/quests/attempts/:attemptId/save-playbook",
      async ({ request, params, body, set }) => {
        const { repo, telegramBotToken } = await getRuntimeContext()
        const caller = await resolveCaller(request.headers, repo, telegramBotToken)
        if (!caller.userId) {
          set.status = 401
          return { error: "Authentication required", code: "UnauthorizedError" }
        }

        const payload = body as { playbookId?: unknown; lessonNote?: unknown } | null
        const playbookId =
          typeof payload?.playbookId === "string" ? payload.playbookId.trim() : ""
        const lessonNote =
          typeof payload?.lessonNote === "string" ? payload.lessonNote.trim() : ""

        if (!playbookId) {
          set.status = 400
          return { error: "playbookId is required", code: "ValidationError" }
        }
        if (lessonNote.length < 1 || lessonNote.length > 1000) {
          set.status = 400
          return {
            error: "lessonNote must be between 1 and 1000 characters",
            code: "ValidationError"
          }
        }

        const [attempt, playbook] = await Promise.all([
          repo.findAttemptById(params.attemptId),
          repo.findOwnedPlaybook(playbookId, caller.userId)
        ])

        if (!attempt || attempt.userId !== caller.userId) {
          set.status = 404
          return { error: "Quest attempt not found", code: "NotFoundError" }
        }
        if (!playbook) {
          set.status = 404
          return { error: "Playbook not found", code: "NotFoundError" }
        }

        const studyCase = await repo.upsertPlaybookStudyCase({
          id: crypto.randomUUID(),
          playbookId: playbook.id,
          attemptId: attempt.id,
          userId: caller.userId,
          lessonNote,
          createdAt: new Date()
        })

        return { studyCase }
      },
      {
        params: t.Object({
          attemptId: t.String({ minLength: 1, maxLength: 128 })
        })
      }
    )
    .get(
      "/api/quests/:slug",
      async ({ request, params, query, set }) => {
        if (isReservedQuestSlug(params.slug)) {
          set.status = 400
          return { error: "Reserved quest slug", code: "ValidationError" }
        }

        const { repo, telegramBotToken } = await getRuntimeContext()
        const publicScenario = repo.findScenarioPublicBySlug
          ? await repo.findScenarioPublicBySlug(params.slug)
          : await repo.findScenarioBySlug(params.slug).then((s) => (s ? buildPublicQuestPayload(s) : null))
        if (!publicScenario) {
          set.status = 404
          return { error: "Quest not found", code: "NotFoundError" }
        }

        const caller = await resolveCaller(request.headers, repo, telegramBotToken)
        if (publicScenario.visibility === "member_only" && !caller.userId) {
          set.status = 401
          return { error: "Member authentication required", code: "UnauthorizedError" }
        }

        const isEmbedMode = query.embed === "1" || query.embed === "true"
        if (
          isEmbedMode &&
          (!publicScenario.embedEnabled || publicScenario.visibility !== "public")
        ) {
          set.status = 403
          return { error: "Embedding is disabled for this quest", code: "ForbiddenError" }
        }

        const counts = await repo.countAttemptsByScenario([publicScenario.id])
        const participantCount = counts.get(publicScenario.id) ?? 0
        const quest = buildPublicQuestPayload(publicScenario)

        if (!caller.userId) {
          return {
            quest,
            participantCount,
            hasAttempted: false,
            attempt: null,
            reveal: null,
            cohortStats: null,
            percentile: null
          }
        }

        const existingAttempt = await repo.findUserAttemptForScenario(
          caller.userId,
          publicScenario.id
        )
        if (!existingAttempt) {
          return {
            quest,
            participantCount,
            hasAttempted: false,
            attempt: null,
            reveal: null,
            cohortStats: null,
            percentile: null
          }
        }

        const fullScenario = await repo.findScenarioBySlug(params.slug)
        const attemptsWithHandles = await repo.listScenarioAttemptsWithHandles(publicScenario.id)
        const cohortStats = computeQuestCohortStats(attemptsWithHandles.map((x) => x.attempt))
        const { callerPercentile } = computeQuestLeaderboardAndRank(
          publicScenario,
          attemptsWithHandles,
          existingAttempt.id
        )

        return {
          quest,
          participantCount,
          hasAttempted: true,
          attempt: sanitizeAttemptForResponse(existingAttempt),
          reveal: fullScenario ? buildRevealForAttempt(existingAttempt, fullScenario) : null,
          cohortStats,
          percentile: callerPercentile
        }
      },
      {
        params: t.Object({
          slug: t.String({ minLength: 1, maxLength: 128 })
        }),
        query: t.Object({
          embed: t.Optional(t.String())
        })
      }
    )
    .post(
      "/api/quests/:slug/submit",
      async ({ request, params, body, set }) => {
        if (isReservedQuestSlug(params.slug)) {
          set.status = 400
          return { error: "Reserved quest slug", code: "ValidationError" }
        }

        const { repo, secret, turnstileSecret, telegramBotToken } = await getRuntimeContext()
        const scenario = await repo.findScenarioBySlug(params.slug)
        if (!scenario) {
          set.status = 404
          return { error: "Quest not found", code: "NotFoundError" }
        }

        const caller = await resolveCaller(request.headers, repo, telegramBotToken)
        if (scenario.visibility === "member_only" && !caller.userId) {
          set.status = 401
          return { error: "Member authentication required", code: "UnauthorizedError" }
        }

        const rawBody = (body ?? {}) as Record<string, unknown>
        const rawSurface =
          typeof rawBody.sourceSurface === "string"
            ? (rawBody.sourceSurface.trim() as QuestSourceSurface)
            : null
        const sourceSurface: QuestSourceSurface =
          rawSurface && ALLOWED_SOURCE_SURFACES.has(rawSurface)
            ? rawSurface
            : caller.authMethod === "tma"
              ? "tma"
              : caller.userId
                ? "web_member"
                : "web_public"

        if (
          sourceSurface === "embed" &&
          (!scenario.embedEnabled || scenario.visibility !== "public")
        ) {
          set.status = 403
          return { error: "Embedding is disabled for this quest", code: "ForbiddenError" }
        }

        const ticket: SniperTicketInput = {
          action: rawBody.action as QuestAction,
          orderType: (rawBody.orderType as QuestOrderType | null | undefined) ?? null,
          entryPriceRebased:
            typeof rawBody.entryPriceRebased === "number" ? rawBody.entryPriceRebased : null,
          slPriceRebased:
            typeof rawBody.slPriceRebased === "number" ? rawBody.slPriceRebased : null,
          tpPriceRebased:
            typeof rawBody.tpPriceRebased === "number" ? rawBody.tpPriceRebased : null,
          confidencePct: typeof rawBody.confidencePct === "number" ? rawBody.confidencePct : -1,
          playbookTag: sanitizeShortText(rawBody.playbookTag, 64),
          invalidationNote: sanitizeShortText(rawBody.invalidationNote, 400),
          timeframesViewed: Array.isArray(rawBody.timeframesViewed)
            ? rawBody.timeframesViewed.filter((x): x is string => typeof x === "string").slice(0, 6)
            : []
        }

        const validation = validateSniperTicket(ticket, scenario.blindPayload)
        if (!validation.ok) {
          set.status = 400
          return {
            error: validation.message,
            code: "ValidationError",
            field: validation.code
          }
        }

        const clientIp = extractClientIp(request)
        const ipHash = hashClientIp(clientIp, secret)
        const now = new Date()

        if (caller.userId) {
          const existing = await repo.findUserAttemptForScenario(caller.userId, scenario.id)
          if (existing) {
            set.status = 409
            return {
              error: "You have already submitted an attempt for this quest",
              code: "ConflictError"
            }
          }
        } else {
          const requiresTurnstile = caller.userId === null && caller.authMethod !== "tma"
          if (requiresTurnstile) {
            const turnstileToken =
              typeof rawBody.turnstileToken === "string" ? rawBody.turnstileToken : null
            const turnstileOk = await runTurnstileCheck(turnstileToken, clientIp, turnstileSecret)
            if (!turnstileOk) {
              set.status = 403
              return { error: "Turnstile verification failed", code: "TurnstileFailed" }
            }
          }
        }

        const evaluation = evaluateQuestAttempt(
          ticket,
          scenario.blindPayload,
          scenario.sealedPayload
        )
        const isCuratorSpoiled = caller.userId
          ? await repo.hasCuratorViewedScenario(scenario.id, caller.userId)
          : false
        const isClosedForOfficialLeaderboard = isScenarioClosedForOfficial(scenario, now)
        const isVerifiedOfficial = Boolean(
          caller.userId && !isCuratorSpoiled && !isClosedForOfficialLeaderboard
        )
        const persistedQuestPhiPoints = caller.userId
          ? isVerifiedOfficial
            ? evaluation.questPhiPoints
            : 0
          : isClosedForOfficialLeaderboard
            ? 0
            : evaluation.questPhiPoints

        const attemptId = crypto.randomUUID()
        const embedHost = sanitizeEmbedHost(rawBody.embedHost)
        const utmSource = sanitizeShortText(rawBody.utmSource, 64)
        let guestClaimToken: string | null = null

        const buildAttemptRecord = (
          tokenHash: string | null,
          expiresAt: Date | null
        ): QuestAttemptRecord => ({
          id: attemptId,
          scenarioId: scenario.id,
          userId: caller.userId,
          ipHash,
          guestClaimTokenHash: tokenHash,
          guestClaimExpiresAt: expiresAt,
          claimedAt: null,
          isVerifiedOfficial,
          sourceSurface,
          embedHost,
          action: ticket.action,
          orderType: ticket.action === "no_trade" ? null : (ticket.orderType ?? null),
          entryPriceRebased:
            ticket.action === "no_trade"
              ? null
              : ticket.orderType === "limit"
                ? (ticket.entryPriceRebased ?? null)
                : evaluation.fillPriceRebased,
          slPriceRebased:
            ticket.action === "no_trade" ? null : (ticket.slPriceRebased ?? null),
          tpPriceRebased:
            ticket.action === "no_trade" ? null : (ticket.tpPriceRebased ?? null),
          plannedRr: evaluation.plannedRr,
          confidencePct: ticket.confidencePct,
          playbookTag: ticket.playbookTag ?? null,
          invalidationNote: ticket.invalidationNote ?? null,
          timeframesViewed: ticket.timeframesViewed,
          outcome: evaluation.outcome,
          simulatedR: evaluation.simulatedR,
          maeR: evaluation.maeR,
          mfeR: evaluation.mfeR,
          brierScore: evaluation.brierScore,
          processScore: evaluation.processScore,
          calibrationScore: evaluation.calibrationScore,
          outcomeScore: evaluation.outcomeScore,
          compositeScore: evaluation.compositeScore,
          questPhiPoints: persistedQuestPhiPoints,
          createdAt: now
        })

        let saved: QuestAttemptRecord
        if (caller.userId) {
          try {
            saved = await repo.insertAttempt(buildAttemptRecord(null, null))
          } catch (err) {
            if (isPgUniqueViolation(err)) {
              set.status = 409
              return {
                error: "You have already submitted an attempt for this quest",
                code: "ConflictError"
              }
            }
            throw err
          }
        } else {
          const oneHourAgo = new Date(now.getTime() - 3_600_000)
          const lockedResult = await repo.insertGuestAttemptLocked({
            scenarioId: scenario.id,
            ipHash,
            hourlyCap: GUEST_HOURLY_CAP,
            oneHourAgo,
            buildRecord: (isFirstGuestForIp) => {
              if (!isFirstGuestForIp) {
                guestClaimToken = null
                return buildAttemptRecord(null, null)
              }
              const issuedAtMs = now.getTime()
              const rawToken = signGuestClaimToken(
                { attemptId, scenarioId: scenario.id, issuedAtMs },
                secret
              )
              guestClaimToken = rawToken
              return buildAttemptRecord(
                hashTokenSha256(rawToken),
                new Date(issuedAtMs + GUEST_CLAIM_TTL_MS)
              )
            }
          })
          if (!lockedResult.ok) {
            set.status = 429
            return {
              error: "Too many guest attempts for this quest",
              code: "RateLimited"
            }
          }
          saved = lockedResult.record
        }

        await repo.insertFunnelEvent({
          id: crypto.randomUUID(),
          scenarioId: scenario.id,
          eventType: "submit",
          sourceSurface,
          embedHost,
          utmSource,
          createdAt: now
        })

        if (caller.userId && isVerifiedOfficial) {
          await repo.onOfficialAttemptRecorded(caller.userId)
        }

        const attemptsWithHandles = await repo.listScenarioAttemptsWithHandles(scenario.id)
        const cohortStats = computeQuestCohortStats(attemptsWithHandles.map((x) => x.attempt))
        const { callerPercentile } = computeQuestLeaderboardAndRank(
          scenario,
          attemptsWithHandles,
          saved.id
        )

        const attemptViewToken =
          caller.userId === null
            ? createGuestAttemptViewToken(
                { attemptId: saved.id, scenarioId: scenario.id, issuedAtMs: now.getTime() },
                secret
              )
            : null

        return {
          attempt: sanitizeAttemptForResponse(saved),
          isCuratorSpoiled,
          reveal: {
            futureLtfBars: scenario.sealedPayload.futureLtfBars,
            fillBarTs: evaluation.fillBarTs,
            exitBarTs: evaluation.exitBarTs,
            fillPriceRebased: evaluation.fillPriceRebased,
            exitPriceRebased: evaluation.exitPriceRebased,
            unmask: buildUnmaskPayload(scenario.sealedPayload)
          },
          cohortStats,
          percentile: callerPercentile,
          guestClaimToken,
          attemptViewToken
        }
      },
      {
        params: t.Object({
          slug: t.String({ minLength: 1, maxLength: 128 })
        })
      }
    )
    .get(
      "/api/quests/:slug/stats",
      async ({ request, params, query, set }) => {
        if (isReservedQuestSlug(params.slug)) {
          set.status = 400
          return { error: "Reserved quest slug", code: "ValidationError" }
        }

        const { repo, secret, telegramBotToken } = await getRuntimeContext()
        const scenario = await loadScenarioMetaBySlug(repo, params.slug)
        if (!scenario) {
          set.status = 404
          return { error: "Quest not found", code: "NotFoundError" }
        }

        const caller = await resolveCaller(request.headers, repo, telegramBotToken)
        if (scenario.visibility === "member_only" && !caller.userId) {
          set.status = 401
          return { error: "Member authentication required", code: "UnauthorizedError" }
        }

        let callerAttempt: QuestAttemptRecord | null = null
        if (caller.userId) {
          callerAttempt = await repo.findUserAttemptForScenario(caller.userId, scenario.id)
          if (!callerAttempt && query.attemptId) {
            const byId = await repo.findAttemptById(query.attemptId)
            if (canUseQueryAttemptId(byId, scenario, caller.userId)) {
              callerAttempt = byId
            }
          }
        }
        if (!callerAttempt && query.attemptToken) {
          callerAttempt = await resolveGuestAttemptByToken(
            query.attemptToken,
            scenario.id,
            secret,
            repo
          )
        }

        const unlocked = Boolean(callerAttempt) || scenario.status === "archived"
        if (!unlocked) {
          const counts = await repo.countAttemptsByScenario([scenario.id])
          return {
            slug: scenario.slug,
            status: scenario.status,
            participantCount: counts.get(scenario.id) ?? 0,
            unlocked: false,
            cohortStats: null,
            leaderboard: [],
            callerRank: null,
            callerPercentile: null
          }
        }

        const attemptsWithHandles = await repo.listScenarioAttemptsWithHandles(scenario.id)
        const cohortStats = computeQuestCohortStats(attemptsWithHandles.map((x) => x.attempt))
        const { leaderboard, callerRank, callerPercentile } = computeQuestLeaderboardAndRank(
          scenario,
          attemptsWithHandles,
          callerAttempt?.id ?? null
        )

        return {
          slug: scenario.slug,
          status: scenario.status,
          participantCount: cohortStats.participantCount,
          unlocked: true,
          cohortStats,
          leaderboard,
          callerRank,
          callerPercentile
        }
      },
      {
        params: t.Object({
          slug: t.String({ minLength: 1, maxLength: 128 })
        }),
        query: t.Object({
          attemptId: t.Optional(t.String()),
          attemptToken: t.Optional(t.String())
        })
      }
    )
    .get(
      "/api/quests/:slug/debrief",
      async ({ request, params, query, set }) => {
        if (isReservedQuestSlug(params.slug)) {
          set.status = 400
          return { error: "Reserved quest slug", code: "ValidationError" }
        }

        const { repo, secret, telegramBotToken } = await getRuntimeContext()
        const scenario = await loadScenarioMetaBySlug(repo, params.slug)
        if (!scenario) {
          set.status = 404
          return { error: "Quest not found", code: "NotFoundError" }
        }

        const caller = await resolveCaller(request.headers, repo, telegramBotToken)
        if (scenario.visibility === "member_only" && !caller.userId) {
          set.status = 401
          return { error: "Member authentication required", code: "UnauthorizedError" }
        }

        let hasAttempt = false
        if (caller.userId) {
          const userAttempt = await repo.findUserAttemptForScenario(caller.userId, scenario.id)
          if (userAttempt) hasAttempt = true
          if (!hasAttempt && query.attemptId) {
            const byId = await repo.findAttemptById(query.attemptId)
            if (canUseQueryAttemptId(byId, scenario, caller.userId)) {
              hasAttempt = true
            }
          }
        }
        if (!hasAttempt && query.attemptToken) {
          const guestAttempt = await resolveGuestAttemptByToken(
            query.attemptToken,
            scenario.id,
            secret,
            repo
          )
          if (guestAttempt) hasAttempt = true
        }

        if (!hasAttempt) {
          set.status = 403
          return {
            error: "Submit an attempt on this quest to unlock debrief discussion",
            code: "ForbiddenError"
          }
        }

        const comments = await repo.listDebriefComments(scenario.id)
        return { comments }
      },
      {
        params: t.Object({
          slug: t.String({ minLength: 1, maxLength: 128 })
        }),
        query: t.Object({
          attemptId: t.Optional(t.String()),
          attemptToken: t.Optional(t.String())
        })
      }
    )
    .post(
      "/api/quests/:slug/debrief",
      async ({ request, params, body, set }) => {
        if (isReservedQuestSlug(params.slug)) {
          set.status = 400
          return { error: "Reserved quest slug", code: "ValidationError" }
        }

        const { repo, telegramBotToken } = await getRuntimeContext()
        const scenario = await loadScenarioMetaBySlug(repo, params.slug)
        if (!scenario) {
          set.status = 404
          return { error: "Quest not found", code: "NotFoundError" }
        }

        const caller = await resolveCaller(request.headers, repo, telegramBotToken)
        if (!caller.userId) {
          set.status = 401
          return { error: "Authentication required", code: "UnauthorizedError" }
        }

        const userAttempt = await repo.findUserAttemptForScenario(caller.userId, scenario.id)
        if (!userAttempt) {
          set.status = 403
          return {
            error: "Submit an attempt on this quest before posting in debrief",
            code: "ForbiddenError"
          }
        }

        const payload = body as { body?: unknown } | null
        const trimmed = typeof payload?.body === "string" ? payload.body.trim() : ""
        if (trimmed.length < 1 || trimmed.length > 600) {
          set.status = 400
          return {
            error: "Debrief comment must be between 1 and 600 characters",
            code: "ValidationError"
          }
        }

        const comment = await repo.insertDebriefComment({
          id: crypto.randomUUID(),
          scenarioId: scenario.id,
          userId: caller.userId,
          attemptId: userAttempt.id,
          body: trimmed,
          createdAt: new Date()
        })

        return { comment }
      },
      {
        params: t.Object({
          slug: t.String({ minLength: 1, maxLength: 128 })
        })
      }
    )
    .post(
      "/api/quests/:slug/funnel",
      async ({ request, params, body, set }) => {
        if (isReservedQuestSlug(params.slug)) {
          set.status = 400
          return { error: "Reserved quest slug", code: "ValidationError" }
        }

        const { repo, telegramBotToken } = await getRuntimeContext()
        const scenario = await loadScenarioMetaBySlug(repo, params.slug)
        if (!scenario) {
          set.status = 404
          return { error: "Quest not found", code: "NotFoundError" }
        }

        const caller = await resolveCaller(request.headers, repo, telegramBotToken)
        if (scenario.visibility === "member_only" && !caller.userId) {
          set.status = 401
          return { error: "Member authentication required", code: "UnauthorizedError" }
        }

        const payload = body as {
          eventType?: unknown
          sourceSurface?: unknown
          embedHost?: unknown
          utmSource?: unknown
        } | null

        const eventType =
          typeof payload?.eventType === "string" ? payload.eventType.trim() : ""
        if (!ALLOWED_FUNNEL_EVENTS.has(eventType)) {
          set.status = 400
          return {
            error: "eventType must be view, start, or register_converted",
            code: "ValidationError"
          }
        }

        let sourceSurface: QuestSourceSurface = "web_public"
        if (payload?.sourceSurface !== undefined && payload?.sourceSurface !== null) {
          const candidate =
            typeof payload.sourceSurface === "string" ? payload.sourceSurface.trim() : ""
          if (!ALLOWED_SOURCE_SURFACES.has(candidate as QuestSourceSurface)) {
            set.status = 400
            return {
              error: "sourceSurface must be one of web_member, web_public, embed, tma",
              code: "ValidationError"
            }
          }
          sourceSurface = candidate as QuestSourceSurface
        }

        const embedHost = sanitizeEmbedHost(payload?.embedHost)
        const utmSource = sanitizeShortText(payload?.utmSource, 64)

        await repo.insertFunnelEvent({
          id: crypto.randomUUID(),
          scenarioId: scenario.id,
          eventType: eventType as "view" | "start" | "register_converted",
          sourceSurface,
          embedHost,
          utmSource,
          createdAt: new Date()
        })

        return { recorded: true }
      },
      {
        params: t.Object({
          slug: t.String({ minLength: 1, maxLength: 128 })
        })
      }
    )
    .get(
      "/api/embed/shell/q/:slug",
      async ({ params }) => {
        if (isReservedQuestSlug(params.slug)) {
          return new Response("Reserved quest slug", {
            status: 400,
            headers: {
              "content-type": "text/plain; charset=utf-8",
              "content-security-policy": "frame-ancestors 'none'"
            }
          })
        }

        const { repo, webUrl } = await getRuntimeContext()
        let scenarioPolicy: QuestScenarioEmbedPolicy | null = null
        if (repo.findScenarioEmbedPolicyBySlug) {
          scenarioPolicy = await repo.findScenarioEmbedPolicyBySlug(params.slug)
        } else {
          const meta = await loadScenarioMetaBySlug(repo, params.slug)
          scenarioPolicy = meta
            ? {
                id: meta.id,
                slug: meta.slug,
                status: meta.status,
                visibility: meta.visibility,
                embedEnabled: meta.embedEnabled,
                embedAllowedOrigins: meta.embedAllowedOrigins
              }
            : null
        }

        if (!scenarioPolicy) {
          return new Response("Quest not available for embedding", {
            status: 403,
            headers: {
              "content-type": "text/plain; charset=utf-8",
              "content-security-policy": "frame-ancestors 'none'"
            }
          })
        }

        const framePolicy = buildEmbedFrameAncestorsCsp(
          scenarioPolicy.embedEnabled,
          scenarioPolicy.visibility,
          scenarioPolicy.embedAllowedOrigins
        )

        if (!framePolicy.allowed) {
          return new Response("Embedding disabled for this quest", {
            status: 403,
            headers: {
              "content-type": "text/plain; charset=utf-8",
              "content-security-policy": "frame-ancestors 'none'"
            }
          })
        }

        const html = options.loadEmbedShellHtml
          ? await options.loadEmbedShellHtml()
          : await defaultLoadEmbedShellHtml(webUrl)

        return new Response(html, {
          status: 200,
          headers: {
            "content-type": "text/html; charset=utf-8",
            "content-security-policy": framePolicy.csp
          }
        })
      },
      {
        params: t.Object({
          slug: t.String({ minLength: 1, maxLength: 128 })
        })
      }
    )
}

export const questRoutes = createQuestRoutes()
