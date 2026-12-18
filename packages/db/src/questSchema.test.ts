import { describe, expect, test } from "bun:test"
import { getTableName } from "drizzle-orm"
import { getTableConfig } from "drizzle-orm/pg-core"
import {
  chartQuestAttempts,
  chartQuestBuildRequests,
  chartQuestCuratorViews,
  chartQuestDebriefComments,
  chartQuestFunnelEvents,
  chartQuestScenarios,
  playbookQuestStudyCases
} from "./questSchema"
import { ensureQuestTables } from "./questBootstrap"
import { botJobs } from "./schema"

describe("chart quest drizzle schema", () => {
  test("defines exact table names for all 7 chart quest tables", () => {
    expect(getTableName(chartQuestScenarios)).toBe("chart_quest_scenarios")
    expect(getTableName(chartQuestAttempts)).toBe("chart_quest_attempts")
    expect(getTableName(chartQuestDebriefComments)).toBe("chart_quest_debrief_comments")
    expect(getTableName(chartQuestFunnelEvents)).toBe("chart_quest_funnel_events")
    expect(getTableName(playbookQuestStudyCases)).toBe("playbook_quest_study_cases")
    expect(getTableName(chartQuestBuildRequests)).toBe("chart_quest_build_requests")
    expect(getTableName(chartQuestCuratorViews)).toBe("chart_quest_curator_views")
  })

  test("defines chart_quest_scenarios columns, defaults, and indexes", () => {
    const cfg = getTableConfig(chartQuestScenarios)
    const colMap = new Map(cfg.columns.map((c) => [c.name, c]))

    expect(Array.from(colMap.keys())).toEqual([
      "id",
      "slug",
      "quest_number",
      "kind",
      "status",
      "visibility",
      "embed_enabled",
      "embed_allowed_origins",
      "title",
      "difficulty",
      "active_date_key",
      "published_at",
      "closes_at",
      "blind_payload",
      "sealed_payload",
      "created_by_user_id",
      "created_at",
      "updated_at"
    ])

    expect(colMap.get("id")?.primary).toBe(true)
    expect(colMap.get("slug")?.isUnique).toBe(true)
    expect(colMap.get("slug")?.notNull).toBe(true)
    expect(colMap.get("quest_number")?.isUnique).toBe(true)
    expect(colMap.get("status")?.default).toBe("draft")
    expect(colMap.get("visibility")?.default).toBe("public")
    expect(colMap.get("embed_enabled")?.default).toBe(true)
    expect(colMap.get("difficulty")?.default).toBe("standard")
    expect(colMap.get("blind_payload")?.notNull).toBe(true)
    expect(colMap.get("sealed_payload")?.notNull).toBe(true)

    const idxNames = cfg.indexes.map((i) => i.config.name)
    expect(idxNames).toContain("chart_quest_scenarios_status_published_idx")
    expect(idxNames).toContain("chart_quest_scenarios_kind_active_date_idx")
    expect(idxNames).toContain("chart_quest_scenarios_daily_date_uq")

    const dailyUq = cfg.indexes.find((i) => i.config.name === "chart_quest_scenarios_daily_date_uq")
    expect(dailyUq?.config.unique).toBe(true)
    expect(dailyUq?.config.where).toBeDefined()
  })

  test("defines chart_quest_attempts columns, defaults, and indexes", () => {
    const cfg = getTableConfig(chartQuestAttempts)
    const colMap = new Map(cfg.columns.map((c) => [c.name, c]))

    expect(Array.from(colMap.keys())).toEqual([
      "id",
      "scenario_id",
      "user_id",
      "ip_hash",
      "guest_claim_token_hash",
      "guest_claim_expires_at",
      "claimed_at",
      "is_verified_official",
      "source_surface",
      "embed_host",
      "action",
      "order_type",
      "entry_price_rebased",
      "sl_price_rebased",
      "tp_price_rebased",
      "planned_rr",
      "confidence_pct",
      "playbook_tag",
      "invalidation_note",
      "timeframes_viewed",
      "outcome",
      "simulated_r",
      "mae_r",
      "mfe_r",
      "brier_score",
      "process_score",
      "calibration_score",
      "outcome_score",
      "composite_score",
      "quest_phi_points",
      "created_at"
    ])

    expect(colMap.get("id")?.primary).toBe(true)
    expect(colMap.get("scenario_id")?.notNull).toBe(true)
    expect(colMap.get("user_id")?.notNull).toBe(false)
    expect(colMap.get("guest_claim_token_hash")?.isUnique).toBe(true)
    expect(colMap.get("is_verified_official")?.default).toBe(false)
    expect(colMap.get("mae_r")?.default).toBe(0)
    expect(colMap.get("mfe_r")?.default).toBe(0)

    const idxNames = cfg.indexes.map((i) => i.config.name)
    expect(idxNames).toContain("chart_quest_attempts_scenario_user_uq")
    expect(idxNames).toContain("chart_quest_attempts_leaderboard_idx")
    expect(idxNames).toContain("chart_quest_attempts_user_created_idx")
    expect(idxNames).toContain("chart_quest_attempts_scenario_ip_created_idx")

    const scenarioUserUq = cfg.indexes.find(
      (i) => i.config.name === "chart_quest_attempts_scenario_user_uq"
    )
    expect(scenarioUserUq?.config.unique).toBe(true)
    expect(scenarioUserUq?.config.where).toBeDefined()
  })

  test("defines debrief comments, funnel events, study cases, build requests, and curator views", () => {
    const commentsCfg = getTableConfig(chartQuestDebriefComments)
    expect(commentsCfg.columns.map((c) => c.name)).toEqual([
      "id",
      "scenario_id",
      "user_id",
      "attempt_id",
      "body",
      "created_at"
    ])
    expect(commentsCfg.foreignKeys.length).toBe(3)

    const funnelCfg = getTableConfig(chartQuestFunnelEvents)
    expect(funnelCfg.columns.map((c) => c.name)).toEqual([
      "id",
      "scenario_id",
      "event_type",
      "source_surface",
      "embed_host",
      "utm_source",
      "created_at"
    ])
    expect(funnelCfg.foreignKeys.length).toBe(1)

    const studyCasesCfg = getTableConfig(playbookQuestStudyCases)
    expect(studyCasesCfg.columns.map((c) => c.name)).toEqual([
      "id",
      "playbook_id",
      "attempt_id",
      "user_id",
      "lesson_note",
      "created_at"
    ])
    expect(studyCasesCfg.foreignKeys.length).toBe(3)
    expect(studyCasesCfg.indexes.some((i) => i.config.unique)).toBe(true)

    const buildReqCfg = getTableConfig(chartQuestBuildRequests)
    const buildReqMap = new Map(buildReqCfg.columns.map((c) => [c.name, c]))
    expect(Array.from(buildReqMap.keys())).toEqual([
      "id",
      "requested_by_user_id",
      "symbol",
      "cutoff_utc",
      "horizon_minutes",
      "title",
      "slug",
      "kind",
      "mentor_note",
      "status",
      "scenario_id",
      "error_message",
      "created_at",
      "updated_at"
    ])
    expect(buildReqMap.get("horizon_minutes")?.default).toBe(240)
    expect(buildReqMap.get("kind")?.default).toBe("campaign")
    expect(buildReqMap.get("status")?.default).toBe("pending")

    const curatorCfg = getTableConfig(chartQuestCuratorViews)
    expect(curatorCfg.columns.map((c) => c.name)).toEqual([
      "scenario_id",
      "user_id",
      "viewed_at"
    ])
    expect(curatorCfg.primaryKeys.length).toBe(1)
    expect(curatorCfg.primaryKeys[0]?.columns.map((c) => c.name)).toEqual([
      "scenario_id",
      "user_id"
    ])
  })

  test("exposes ensureQuestTables effect and broadcast_daily_quest bot job type", () => {
    expect(ensureQuestTables).toBeDefined()
    const jobType: typeof botJobs.$inferInsert.type = "broadcast_daily_quest"
    expect(jobType).toBe("broadcast_daily_quest")
  })
})
