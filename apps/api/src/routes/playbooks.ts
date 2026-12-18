import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { and, desc, eq, inArray, sql } from "drizzle-orm"
import {
  DbService,
  chartQuestAttempts,
  chartQuestScenarios,
  playbookQuestStudyCases,
  tradeJournals,
  tradingPlaybooks,
  type PharkDatabase
} from "@phark/db"
import {
  CreatePlaybookSchema,
  NotFoundError,
  type PlanChartItem
} from "@phark/shared"
import { resolveAuthContext } from "../middleware/session"
import { decodeBody, runEffect } from "../runtime"

const playbookIdParamSchema = t.Object({
  id: t.String({ minLength: 1, maxLength: 128 })
})

function slugifyPlaybook(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
  const suffix = crypto.randomUUID().slice(0, 6)
  return `${base || "playbook"}-${suffix}`
}

export interface PlaybookTradeStats {
  totalTrades: number
  wins: number
  losses: number
  winrate: number | null
  totalR: number
  avgR: number | null
  expectancy: number | null
  onPlanPct: number | null
}

export function computePlaybookStats(
  trades: readonly {
    rMultiple: number | null
    planAdherence: string | null
  }[]
): PlaybookTradeStats {
  const totalTrades = trades.length
  let wins = 0
  let losses = 0
  let rCount = 0
  let totalR = 0
  let winR = 0
  let lossR = 0
  let planChecked = 0
  let onPlan = 0

  for (const tr of trades) {
    if (tr.rMultiple !== null && Number.isFinite(tr.rMultiple)) {
      rCount += 1
      totalR += tr.rMultiple
      if (tr.rMultiple > 0) {
        wins += 1
        winR += tr.rMultiple
      } else if (tr.rMultiple < 0) {
        losses += 1
        lossR += Math.abs(tr.rMultiple)
      }
    }
    if (
      tr.planAdherence === "aligned" ||
      tr.planAdherence === "revised_plan" ||
      tr.planAdherence === "off_plan" ||
      tr.planAdherence === "no_plan"
    ) {
      planChecked += 1
      if (tr.planAdherence === "aligned" || tr.planAdherence === "revised_plan") {
        onPlan += 1
      }
    }
  }

  const decided = wins + losses
  const winrate = decided > 0 ? Math.round((wins / decided) * 1000) / 10 : null
  const avgR = rCount > 0 ? Number((totalR / rCount).toFixed(2)) : null
  const avgWin = wins > 0 ? winR / wins : 0
  const avgLoss = losses > 0 ? lossR / losses : 0
  const winProb = decided > 0 ? wins / decided : 0
  const expectancy =
    decided > 0 ? Number((winProb * avgWin - (1 - winProb) * avgLoss).toFixed(2)) : null
  const onPlanPct = planChecked > 0 ? Math.round((onPlan / planChecked) * 100) : null

  return {
    totalTrades,
    wins,
    losses,
    winrate,
    totalR: Number(totalR.toFixed(2)),
    avgR,
    expectancy,
    onPlanPct
  }
}

function normalizePlaybookInputs(parsed: {
  checklistItems?: readonly string[]
  exampleCharts?: readonly PlanChartItem[]
}) {
  const checklist = Array.from(
    new Set(
      (parsed.checklistItems ?? [])
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
    )
  ).slice(0, 20)

  const charts: PlanChartItem[] = (parsed.exampleCharts ?? []).slice(0, 6).map((c) => ({
    imageUrl: c.imageUrl,
    thumbUrl: c.thumbUrl,
    timeframe: c.timeframe,
    caption: c.caption ?? null,
    width: c.width,
    height: c.height
  }))

  return { checklist, charts }
}

export interface PlaybookQuestStudyCaseItem {
  id: string
  playbookId: string
  attemptId: string
  lessonNote: string
  createdAt: Date
  scenarioSlug: string
  scenarioTitle: string
  symbol: string | null
  regimeTag: string | null
  action: string
  outcome: string
  simulatedR: number
  compositeScore: number
}

async function loadPlaybookQuestStudyCases(
  db: PharkDatabase,
  userId: string,
  playbookIds: readonly string[]
): Promise<Map<string, PlaybookQuestStudyCaseItem[]>> {
  const map = new Map<string, PlaybookQuestStudyCaseItem[]>()
  if (playbookIds.length === 0) return map

  const rows = await db
    .select({
      id: playbookQuestStudyCases.id,
      playbookId: playbookQuestStudyCases.playbookId,
      attemptId: playbookQuestStudyCases.attemptId,
      lessonNote: playbookQuestStudyCases.lessonNote,
      createdAt: playbookQuestStudyCases.createdAt,
      scenarioSlug: chartQuestScenarios.slug,
      scenarioTitle: chartQuestScenarios.title,
      symbol: sql<string | null>`${chartQuestScenarios.sealedPayload}->>'symbol'`,
      regimeTag: sql<string | null>`${chartQuestScenarios.sealedPayload}->>'regimeTag'`,
      action: chartQuestAttempts.action,
      outcome: chartQuestAttempts.outcome,
      simulatedR: chartQuestAttempts.simulatedR,
      compositeScore: chartQuestAttempts.compositeScore
    })
    .from(playbookQuestStudyCases)
    .innerJoin(
      chartQuestAttempts,
      eq(playbookQuestStudyCases.attemptId, chartQuestAttempts.id)
    )
    .innerJoin(
      chartQuestScenarios,
      eq(chartQuestAttempts.scenarioId, chartQuestScenarios.id)
    )
    .where(
      and(
        eq(playbookQuestStudyCases.userId, userId),
        playbookIds.length === 1
          ? eq(playbookQuestStudyCases.playbookId, playbookIds[0]!)
          : inArray(playbookQuestStudyCases.playbookId, [...playbookIds])
      )
    )
    .orderBy(desc(playbookQuestStudyCases.createdAt))

  for (const row of rows) {
    const arr = map.get(row.playbookId)
    if (arr) {
      arr.push(row)
    } else {
      map.set(row.playbookId, [row])
    }
  }
  return map
}

export const playbookRoutes = new Elysia({ name: "phark.routes.playbooks", prefix: "/api/playbooks" })
  .get("/", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const dbService = yield* DbService

        const [playbooks, tradeRows] = yield* Effect.all(
          [
            dbService.query(
              (db) =>
                db
                  .select()
                  .from(tradingPlaybooks)
                  .where(eq(tradingPlaybooks.userId, ctx.user.id))
                  .orderBy(desc(tradingPlaybooks.updatedAt)),
              "listPlaybooks"
            ),
            dbService.query(
              (db) =>
                db
                  .select({
                    rMultiple: tradeJournals.rMultiple,
                    playbookId: sql<string | null>`${tradeJournals.metadata}->>'playbookId'`,
                    planAdherence: sql<string | null>`${tradeJournals.metadata}->>'planAdherence'`
                  })
                  .from(tradeJournals)
                  .where(
                    and(
                      eq(tradeJournals.userId, ctx.user.id),
                      sql`${tradeJournals.metadata}->>'playbookId' IS NOT NULL`
                    )
                  ),
              "listPlaybookTradeStats"
            )
          ],
          { concurrency: "unbounded" }
        )

        const studyCasesByPlaybook = yield* dbService.query(
          (db) =>
            loadPlaybookQuestStudyCases(
              db,
              ctx.user.id,
              playbooks.map((pb) => pb.id)
            ),
          "listPlaybookQuestStudyCases"
        )

        const tradesByPlaybook = new Map<
          string,
          { rMultiple: number | null; planAdherence: string | null }[]
        >()
        for (const row of tradeRows) {
          if (!row.playbookId) continue
          const arr = tradesByPlaybook.get(row.playbookId)
          if (arr) {
            arr.push({ rMultiple: row.rMultiple, planAdherence: row.planAdherence })
          } else {
            tradesByPlaybook.set(row.playbookId, [
              { rMultiple: row.rMultiple, planAdherence: row.planAdherence }
            ])
          }
        }

        return {
          playbooks: playbooks.map((pb) => ({
            ...pb,
            stats: computePlaybookStats(tradesByPlaybook.get(pb.id) ?? []),
            questStudyCases: studyCasesByPlaybook.get(pb.id) ?? []
          }))
        }
      }),
      set
    )
  )
  .get(
    "/:id",
    ({ request, params, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const dbService = yield* DbService

          const [playbook] = yield* dbService.query(
            (db) =>
              db
                .select()
                .from(tradingPlaybooks)
                .where(
                  and(
                    eq(tradingPlaybooks.id, params.id),
                    eq(tradingPlaybooks.userId, ctx.user.id)
                  )
                )
                .limit(1),
            "getPlaybookDetail"
          )

          if (!playbook) {
            return yield* Effect.fail(new NotFoundError({ resource: "Playbook", id: params.id }))
          }

          const [linkedTrades, studyCasesMap] = yield* Effect.all(
            [
              dbService.query(
                (db) =>
                  db
                    .select({
                      rMultiple: tradeJournals.rMultiple,
                      planAdherence: sql<string | null>`${tradeJournals.metadata}->>'planAdherence'`
                    })
                    .from(tradeJournals)
                    .where(
                      and(
                        eq(tradeJournals.userId, ctx.user.id),
                        sql`${tradeJournals.metadata}->>'playbookId' = ${params.id}`
                      )
                    ),
                "getPlaybookDetailStats"
              ),
              dbService.query(
                (db) => loadPlaybookQuestStudyCases(db, ctx.user.id, [params.id]),
                "getPlaybookDetailQuestStudyCases"
              )
            ],
            { concurrency: "unbounded" }
          )

          return {
            playbook: {
              ...playbook,
              stats: computePlaybookStats(linkedTrades),
              questStudyCases: studyCasesMap.get(params.id) ?? []
            }
          }
        }),
        set
      ),
    { params: playbookIdParamSchema }
  )
  .post("/", ({ request, body, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const parsed = yield* decodeBody(CreatePlaybookSchema, body)
        const dbService = yield* DbService
        const id = crypto.randomUUID()
        const now = new Date()

        const { checklist, charts } = normalizePlaybookInputs(parsed)

        const [created] = yield* dbService.query(
          (db) =>
            db
              .insert(tradingPlaybooks)
              .values({
                id,
                userId: ctx.user.id,
                name: parsed.name.trim(),
                slug: slugifyPlaybook(parsed.name.trim()),
                summary: parsed.summary?.trim() || null,
                assetClass: parsed.assetClass ?? null,
                setupType: parsed.setupType?.trim() || null,
                entryCriteria: parsed.entryCriteria.trim(),
                invalidationRules: parsed.invalidationRules?.trim() || null,
                checklistItems: checklist,
                exampleCharts: charts,
                isArchived: parsed.isArchived ?? false,
                createdAt: now,
                updatedAt: now
              })
              .returning(),
          "createPlaybook"
        )

        return {
          playbook: {
            ...created!,
            stats: computePlaybookStats([]),
            questStudyCases: []
          }
        }
      }),
      set
    )
  )
  .patch(
    "/:id",
    ({ request, params, body, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const parsed = yield* decodeBody(CreatePlaybookSchema, body)
          const dbService = yield* DbService

          const [existing] = yield* dbService.query(
            (db) =>
              db
                .select({ id: tradingPlaybooks.id })
                .from(tradingPlaybooks)
                .where(
                  and(
                    eq(tradingPlaybooks.id, params.id),
                    eq(tradingPlaybooks.userId, ctx.user.id)
                  )
                )
                .limit(1),
            "getPlaybookForUpdate"
          )

          if (!existing) {
            return yield* Effect.fail(new NotFoundError({ resource: "Playbook", id: params.id }))
          }

          const { checklist, charts } = normalizePlaybookInputs(parsed)

          const [updated] = yield* dbService.query(
            (db) =>
              db
                .update(tradingPlaybooks)
                .set({
                  name: parsed.name.trim(),
                  summary: parsed.summary?.trim() || null,
                  assetClass: parsed.assetClass ?? null,
                  setupType: parsed.setupType?.trim() || null,
                  entryCriteria: parsed.entryCriteria.trim(),
                  invalidationRules: parsed.invalidationRules?.trim() || null,
                  checklistItems: checklist,
                  exampleCharts: charts,
                  isArchived: parsed.isArchived ?? false,
                  updatedAt: new Date()
                })
                .where(
                  and(
                    eq(tradingPlaybooks.id, params.id),
                    eq(tradingPlaybooks.userId, ctx.user.id)
                  )
                )
                .returning(),
            "updatePlaybook"
          )

          if (!updated) {
            return yield* Effect.fail(new NotFoundError({ resource: "Playbook", id: params.id }))
          }

          const [linkedTrades, studyCasesMap] = yield* Effect.all(
            [
              dbService.query(
                (db) =>
                  db
                    .select({
                      rMultiple: tradeJournals.rMultiple,
                      planAdherence: sql<string | null>`${tradeJournals.metadata}->>'planAdherence'`
                    })
                    .from(tradeJournals)
                    .where(
                      and(
                        eq(tradeJournals.userId, ctx.user.id),
                        sql`${tradeJournals.metadata}->>'playbookId' = ${params.id}`
                      )
                    ),
                "getUpdatedPlaybookStats"
              ),
              dbService.query(
                (db) => loadPlaybookQuestStudyCases(db, ctx.user.id, [params.id]),
                "getUpdatedPlaybookQuestStudyCases"
              )
            ],
            { concurrency: "unbounded" }
          )

          return {
            playbook: {
              ...updated,
              stats: computePlaybookStats(linkedTrades),
              questStudyCases: studyCasesMap.get(params.id) ?? []
            }
          }
        }),
        set
      ),
    { params: playbookIdParamSchema }
  )
  .delete(
    "/:id",
    ({ request, params, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const dbService = yield* DbService

          const [deleted] = yield* dbService.query(
            (db) =>
              db
                .delete(tradingPlaybooks)
                .where(
                  and(
                    eq(tradingPlaybooks.id, params.id),
                    eq(tradingPlaybooks.userId, ctx.user.id)
                  )
                )
                .returning({ id: tradingPlaybooks.id }),
            "deletePlaybook"
          )

          if (!deleted) {
            return yield* Effect.fail(new NotFoundError({ resource: "Playbook", id: params.id }))
          }

          return { deleted: true, id: deleted.id }
        }),
        set
      ),
    { params: playbookIdParamSchema }
  )
