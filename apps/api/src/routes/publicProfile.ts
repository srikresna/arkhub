import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { desc, eq, or, sql } from "drizzle-orm"
import {
  DbService,
  roles,
  userGamificationProfiles,
  userRoles
} from "@phark/db"
import { NotFoundError } from "@phark/shared"
import { runEffect } from "../runtime"
import { syncUserMilestonesEffect } from "../services/gamification"

const publicHandleParamSchema = t.Object({
  handle: t.String({ minLength: 1, maxLength: 128 })
})

const PUBLIC_PROFILE_CACHE_TTL_MS = 30_000
const PUBLIC_PROFILE_CACHE_MAX = 200
const publicProfileCache = new Map<string, { payload: unknown; expiresAt: number }>()

export function invalidatePublicProfileCache(
  identifiers: readonly (string | null | undefined)[]
): void {
  for (const raw of identifiers) {
    const key = raw?.trim().replace(/^@/, "").toLowerCase()
    if (key) publicProfileCache.delete(key)
  }
}

export const publicProfileRoutes = new Elysia({
  name: "phark.routes.publicProfile",
  prefix: "/api/public/profile"
}).get(
  "/:handle",
  ({ params, set }) =>
    runEffect(
      Effect.gen(function* () {
        let decoded = ""
        try {
          decoded = decodeURIComponent(params.handle)
        } catch {
          return yield* Effect.fail(new NotFoundError({ resource: "PublicProfile", id: params.handle }))
        }
        const rawKey = decoded.trim().replace(/^@/, "")
        if (!rawKey) {
          return yield* Effect.fail(new NotFoundError({ resource: "PublicProfile", id: rawKey }))
        }
        const normalizedHandle = rawKey.toLowerCase()

        const cached = publicProfileCache.get(normalizedHandle)
        if (cached && cached.expiresAt > Date.now()) {
          set.headers["cache-control"] = "public, max-age=30"
          return cached.payload
        }

        const dbService = yield* DbService
        const rows = yield* dbService.query(
          (db) =>
            db
              .select({
                userId: userGamificationProfiles.userId,
                publicProfileOptIn: userGamificationProfiles.publicProfileOptIn,
                publicHandle: userGamificationProfiles.publicHandle,
                bio: userGamificationProfiles.bio,
                tradingStyle: userGamificationProfiles.tradingStyle,
                primarySymbols: userGamificationProfiles.primarySymbols,
                favoriteSession: userGamificationProfiles.favoriteSession,
                timezone: userGamificationProfiles.timezone,
                tradingRules: userGamificationProfiles.tradingRules
              })
              .from(userGamificationProfiles)
              .where(
                or(
                  sql`lower(${userGamificationProfiles.publicHandle}) = ${normalizedHandle}`,
                  eq(userGamificationProfiles.userId, rawKey)
                )
              )
              .limit(2),
          "publicProfileLookup"
        )

        const targetProfile =
          rows.find((r) => r.publicHandle?.toLowerCase() === normalizedHandle) ?? rows[0] ?? null

        if (!targetProfile || !targetProfile.publicProfileOptIn) {
          return yield* Effect.fail(new NotFoundError({ resource: "PublicProfile", id: rawKey }))
        }

        const targetUserId = targetProfile.userId
        const [result, topRoleRows] = yield* Effect.all(
          [
            syncUserMilestonesEffect(targetUserId, {
              enqueueNotification: false,
              readOnly: true
            }),
            dbService.query(
              (db) =>
                db
                  .select({
                    name: roles.name,
                    badgeTone: roles.badgeTone,
                    priority: roles.priority
                  })
                  .from(userRoles)
                  .innerJoin(roles, eq(userRoles.roleId, roles.id))
                  .where(eq(userRoles.userId, targetUserId))
                  .orderBy(desc(roles.priority))
                  .limit(1),
              "publicProfileTopRole"
            )
          ],
          { concurrency: "unbounded" }
        )

        if (!result) {
          return yield* Effect.fail(new NotFoundError({ resource: "PublicProfile", id: rawKey }))
        }

        const topRole = topRoleRows[0]
        const resolvedHandle = targetProfile.publicHandle ?? result.handle

        const publicDossiers = result.userTrades
          .filter((tr) => Boolean(tr.shareEnabled && tr.shareSlug))
          .sort((a, b) => b.openedAt.getTime() - a.openedAt.getTime())
          .slice(0, 12)
          .map((tr) => ({
            id: tr.id,
            symbol: tr.symbol,
            assetClass: tr.assetClass,
            direction: tr.direction,
            rMultiple: tr.rMultiple,
            openedAt: tr.openedAt,
            slug: tr.shareSlug!
          }))

        const unlockedBadges = result.summary.badges
          .filter((b) => b.unlocked)
          .map((b) => ({
            id: b.id,
            titleId: b.titleId,
            titleEn: b.titleEn,
            icon: b.icon,
            category: b.category,
            currentTier: b.currentTier,
            currentTierName: b.currentTierName,
            currentTierRoman: b.currentTierRoman
          }))

        const payload = {
          profile: {
            handle: resolvedHandle,
            displayHandle: resolvedHandle,
            bio: targetProfile.bio,
            image: result.user.image,
            roleName: topRole?.name ?? "Member",
            roleBadgeTone: topRole?.badgeTone ?? ("neutral" as const),
            memberSince: result.user.createdAt,
            tradingStyle: targetProfile.tradingStyle ?? null,
            primarySymbols: targetProfile.primarySymbols ?? [],
            favoriteSession: targetProfile.favoriteSession ?? null,
            timezone: targetProfile.timezone ?? "Asia/Jakarta",
            tradingRules: targetProfile.tradingRules ?? []
          },
          summary: {
            phiPoints: result.summary.phiPoints,
            monthlyPhiPoints: result.summary.monthlyPhiPoints,
            rank: result.summary.rank,
            progressPercent: result.summary.progressPercent,
            dailyStreak: {
              current: result.summary.dailyStreak.current,
              longest: result.summary.dailyStreak.longest,
              activeToday: result.summary.dailyStreak.activeToday
            },
            weeklyStreak: {
              current: result.summary.weeklyStreak.current,
              longest: result.summary.weeklyStreak.longest
            },
            stats: {
              totalTrades: result.summary.stats.totalTrades,
              reviewedTrades: result.summary.stats.reviewedTrades,
              avgDisciplineScore: result.summary.stats.avgDisciplineScore,
              bestRMultiple: result.summary.stats.bestRMultiple,
              planAccuracyPct: result.summary.stats.planAccuracyPct,
              planAdherencePct: result.summary.stats.planAdherencePct,
              validPlans: result.summary.stats.validPlans,
              noTradeDays: result.summary.stats.noTradeDays,
              unlockedBadges: result.summary.stats.unlockedBadges,
              totalBadges: result.summary.stats.totalBadges
            }
          },
          unlockedBadges,
          publicDossiers
        }

        if (publicProfileCache.size >= PUBLIC_PROFILE_CACHE_MAX) {
          const oldest = publicProfileCache.keys().next().value
          if (oldest !== undefined) publicProfileCache.delete(oldest)
        }
        publicProfileCache.set(normalizedHandle, {
          payload,
          expiresAt: Date.now() + PUBLIC_PROFILE_CACHE_TTL_MS
        })
        set.headers["cache-control"] = "public, max-age=30"

        return payload
      }),
      set
    ),
  { params: publicHandleParamSchema }
)
