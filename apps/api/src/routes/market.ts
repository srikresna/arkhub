import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { fetchForexFactoryFeed, getDateKeyInTz } from "@phark/shared"
import { resolveAuthContext } from "../middleware/session"
import { runEffect } from "../runtime"

export const marketRoutes = new Elysia({ prefix: "/api/market" }).get(
  "/news",
  ({ request, query, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* resolveAuthContext(request.headers)
        const week: "this" | "next" = query.week === "next" ? "next" : "this"
        const impactFilter = (query.impact ?? "all").toLowerCase()
        const countryFilter = (query.country ?? "all").toUpperCase()

        const feed = yield* Effect.promise(() => fetchForexFactoryFeed(week))
        const now = new Date()
        const nowMs = now.getTime()
        const todayWibKey = getDateKeyInTz(now, "Asia/Jakarta")
        const todayNyKey = getDateKeyInTz(now, "America/New_York")

        const enriched = feed.events.map((ev) => {
          const evDate = new Date(ev.timestampMs)
          const wibDayKey = getDateKeyInTz(evDate, "Asia/Jakarta")
          const nyDayKey = getDateKeyInTz(evDate, "America/New_York")
          const minutesUntil = Math.round((ev.timestampMs - nowMs) / 60_000)
          return {
            ...ev,
            wibDayKey,
            nyDayKey,
            isPast: ev.timestampMs < nowMs,
            isTodayWib: wibDayKey === todayWibKey,
            isTodayNy: nyDayKey === todayNyKey,
            minutesUntil
          }
        })

        const highImpactToday = enriched.filter(
          (ev) => ev.impact === "High" && (ev.isTodayWib || ev.isTodayNy)
        )

        const availableCountries = Array.from(
          new Set(enriched.map((ev) => ev.country))
        ).sort()

        const filtered = enriched.filter((ev) => {
          if (impactFilter === "high" && ev.impact !== "High") return false
          if (impactFilter === "high_medium" && ev.impact !== "High" && ev.impact !== "Medium") {
            return false
          }
          if (countryFilter !== "ALL" && ev.country !== countryFilter) return false
          return true
        })

        return {
          source: "Forex Factory",
          week,
          cachedAt: feed.cachedAt,
          stale: feed.stale,
          highImpactTodayCount: highImpactToday.length,
          highImpactToday: highImpactToday.slice(0, 6),
          availableCountries,
          events: filtered
        }
      }),
      set
    ),
  {
    query: t.Object({
      week: t.Optional(t.String()),
      impact: t.Optional(t.String()),
      country: t.Optional(t.String())
    })
  }
)
