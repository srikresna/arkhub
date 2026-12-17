# ΦARK Daily Chart Quest Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build ΦARK Daily Chart Quest—a blind multi-timeframe (HTF/MTF/LTF) execution and probabilistic calibration mini-app synchronized with ΦARK Hub's pure-computed gamification engine, supporting standalone public shareable links (`/q/:slug`), stateless secure external embeds (`/embed/q/:slug`), Telegram Mini App (`/tma/quest`), centralized curation & marketing funnel tracking (`/admin/quests`), and automated pre-baked scenario generation from `ark-watch`.

**Architecture:** Extends `apps/web` with lazy-loaded quest routes using `lightweight-charts` v5, adds deterministic 1-minute execution/Brier/Process scoring and pure-computed gamification integration in `packages/shared`, stores sealed vs. blind JSONB bundles in PostgreSQL (`packages/db`), serves REST + dynamic HTTP CSP embed shells + OG cards from `apps/api`, generates blinded MTF packs + polls on-demand campaign build requests from `ark-watch`, and distributes calm daily digests via `apps/bot`.

**Tech Stack:** TypeScript 5.8, Bun 1.2+, ElysiaJS, Effect, Drizzle ORM, PostgreSQL 17, React 19, Vite 6, Tailwind CSS v4, TanStack Query 5, `lightweight-charts` v5, `sharp`, Caddy, `discord.js` v14, `grammY`, Python 3.11+ (`ark-watch`).

**Spec:** [docs/superpowers/specs/2026-12-18-daily-chart-quest-design.md](file:///d:/remote/ARK/arkhub/docs/superpowers/specs/2026-12-18-daily-chart-quest-design.md)

## Global Constraints

- Do not add code comments in any created or modified source file.
- Never transmit `sealedPayload`, real `symbol`, real `cutoffTs`, or `future1mBars`/`futureLtfBars` to clients before `POST /api/quests/:slug/submit`.
- Never insert simulated quest attempts into `trade_journals` or mutate live journal stats.
- Keep ΦARK gamification purely computed in `packages/shared/src/gamification.ts` (no mutable XP or freeze counter columns in PostgreSQL).
- Keep Quest Streak strictly separate from ΦARK Hub's main live-trading `dailyStreak`.
- `/embed/q/:slug` must execute strictly stateless (`credentials: "omit"`), enforce per-quest `embedAllowedOrigins` via dynamic HTTP `Content-Security-Policy: frame-ancestors` served by `apps/api`, and open claim/debrief actions in a top-level tab (`target="_blank" rel="noopener noreferrer"`).
- Telegram group digests must never send `web_app` inline buttons (use BotFather Direct Link `https://t.me/<bot>/<TELEGRAM_TMA_SHORT_NAME>?startapp=<slug>`, falling back to `/q/:slug`); reserve native `web_app` buttons for private chat `/quest`.
- Maintain full EN/ID bilingual support via `packages/shared/src/i18n.ts` and preserve `bun run test`, `bun run typecheck`, and `bun run build` passing across the monorepo.

## Review Focus

1. **Same-1m-bar SL/TP collision & directional spread application:** When a single 1m bar touches both SL and TP, evaluation must resolve conservatively to `sl` (`-1.0R`), and `spreadBps` must worsen entry/stop fills symmetrically for both `long` and `short` (pinned in Task 1).
2. **Pre-submit `sealedPayload` leakage & right-edge HTF look-ahead:** `GET /api/quests/:slug` must strip all sealed fields until submitted, and `ark-watch` right-edge HTF/MTF bar synthesis must exclude every LTF candle with `ts > cutoff_ts` (pinned in Task 5 & Task 8).
3. **CSP `frame-ancestors` directive injection & disabled-embed bypass:** Malformed `embedAllowedOrigins` values (spaces, semicolons, `http://`, wildcards, path segments) must be rejected/stripped, and `embedEnabled = false` or `member_only` quests must return `403` with `Content-Security-Policy: frame-ancestors 'none'` (pinned in Task 4 & Task 5).
4. **Guest claim token replay, expiry, double-claim, & IP Sybil:** Replaying a used `guestClaimToken`, claiming after 30 minutes, claiming when the user already has a verified attempt on that scenario, or claiming a second guest attempt from the same IP must all be rejected cleanly (pinned in Task 4 & Task 5).
5. **Curator self-play exclusion & UTC-day cap/weekend rollover:** A curator logged in `chart_quest_curator_views` must get `isVerifiedOfficial = false` (`0 ΦP`) on that scenario, and claiming a guest attempt on a later UTC day must apply the 2-quests/UTC-day cap on the effective UTC day without breaking Quest Streak over UTC weekends (pinned in Task 2 & Task 5).

---

### Task 1: Shared Chart Quest Schemas, Deterministic 1m Execution Engine, & Scoring (`packages/shared`)

**Files:**
- Create: `packages/shared/src/chartQuest.ts`
- Create: `packages/shared/src/chartQuest.test.ts`
- Modify: `packages/shared/src/index.ts`

**Interfaces:**
- Consumes: `@phark/shared` `AssetClass` from `packages/shared/src/schemas.ts`
- Produces:
  - Types: `QuestKind`, `QuestStatus`, `QuestVisibility`, `QuestDifficulty`, `QuestSourceSurface`, `QuestAction`, `QuestOrderType`, `QuestOutcome`, `QuestOptimalRegime`, `QuestCandle`, `QuestBlindPayload`, `QuestSealedPayload`, `SniperTicketInput`, `QuestEvaluationResult`, `GamificationChartQuestInput`, `CalibrationBinStat`
  - Functions: `validateSniperTicket(ticket: SniperTicketInput, blind: QuestBlindPayload): { ok: true; plannedRr: number | null } | { ok: false; code: string; message: string }`, `evaluateQuestAttempt(ticket: SniperTicketInput, blind: QuestBlindPayload, sealed: QuestSealedPayload): QuestEvaluationResult`, `computeQuestSingleAttemptPhi(scores: { processScore: number; calibrationScore: number; outcomeScore: number; outcome: QuestOutcome; simulatedR: number }): number`, `computeCalibrationBins(attempts: readonly { confidencePct: number; brierScore: number | null; hit: boolean | null }[]): CalibrationBinStat[]`

- [ ] **Step 1: Write failing unit tests in `packages/shared/src/chartQuest.test.ts`**

```ts
import { describe, expect, test } from "bun:test"
import {
  computeQuestSingleAttemptPhi,
  evaluateQuestAttempt,
  validateSniperTicket,
  type QuestBlindPayload,
  type QuestSealedPayload
} from "./chartQuest"

const baseBlind: QuestBlindPayload = {
  htfTf: "4H",
  mtfTf: "1H",
  ltfTf: "15m",
  htfBars: [],
  mtfBars: [],
  ltfBars: [{ t: 1000, o: 99.5, h: 100.2, l: 99.4, c: 100.0, v: 100 }],
  cutoffSyntheticTs: 1000,
  sessionLabel: "Wednesday · NY AM",
  atrLtfRebased: 1.0,
  spreadBps: 2
}

const baseSealed: QuestSealedPayload = {
  symbol: "XAUUSD",
  assetClass: "commodities",
  realCutoffTs: 1700000000,
  scaleFactor: 0.05,
  optimalRegime: "directional_long",
  regimeTag: "Trend Continuation",
  futureLtfBars: [],
  future1mBars: [
    { t: 1060, o: 100.0, h: 102.5, l: 98.5, c: 101.0, v: 50 }
  ]
}

describe("chartQuest engine", () => {
  test("rejects micro-stop below 0.15 ATR and distant limit above 2.0 ATR", () => {
    const microSl = validateSniperTicket(
      {
        action: "long",
        orderType: "market",
        entryPriceRebased: 100,
        slPriceRebased: 99.9,
        tpPriceRebased: 101,
        confidencePct: 70,
        timeframesViewed: ["htf", "mtf", "ltf"]
      },
      baseBlind
    )
    expect(microSl.ok).toBe(false)

    const farLimit = validateSniperTicket(
      {
        action: "long",
        orderType: "limit",
        entryPriceRebased: 97.5,
        slPriceRebased: 96.5,
        tpPriceRebased: 100,
        confidencePct: 70,
        timeframesViewed: ["htf", "mtf", "ltf"]
      },
      baseBlind
    )
    expect(farLimit.ok).toBe(false)
  })

  test("resolves same-1m-bar SL and TP collision conservatively to SL first with spread applied", () => {
    const res = evaluateQuestAttempt(
      {
        action: "long",
        orderType: "market",
        entryPriceRebased: 100,
        slPriceRebased: 99.0,
        tpPriceRebased: 102.0,
        confidencePct: 80,
        playbookTag: "BOS / Retest",
        invalidationNote: "Close below LTF HL",
        timeframesViewed: ["htf", "mtf", "ltf"]
      },
      baseBlind,
      baseSealed
    )
    expect(res.outcome).toBe("sl")
    expect(res.simulatedR).toBe(-1)
    expect(res.brierScore).toBeCloseTo(0.64, 4)
    expect(res.processScore).toBe(50)
    expect(res.outcomeScore).toBe(0)
    expect(res.questPhiPoints).toBe(computeQuestSingleAttemptPhi(res))
  })

  test("grades unfilled limit order with neutral calibration 10 and null Brier", () => {
    const res = evaluateQuestAttempt(
      {
        action: "long",
        orderType: "limit",
        entryPriceRebased: 98.2,
        slPriceRebased: 97.2,
        tpPriceRebased: 100.5,
        confidencePct: 75,
        playbookTag: "Pullback",
        invalidationNote: "Sweep low",
        timeframesViewed: ["htf", "mtf", "ltf"]
      },
      baseBlind,
      baseSealed
    )
    expect(res.outcome).toBe("unfilled")
    expect(res.brierScore).toBeNull()
    expect(res.calibrationScore).toBe(10)
    expect(res.outcomeScore).toBe(0)
  })

  test("rewards NO-TRADE on no_trade_trap regime and zero execution bonus on no_trade_missed", () => {
    const trapRes = evaluateQuestAttempt(
      {
        action: "no_trade",
        confidencePct: 85,
        playbookTag: "Range / Chop Trap",
        invalidationNote: "Clean range breakout",
        timeframesViewed: ["htf", "mtf", "ltf"]
      },
      baseBlind,
      { ...baseSealed, optimalRegime: "no_trade_trap" }
    )
    expect(trapRes.outcome).toBe("no_trade_good")
    expect(trapRes.outcomeScore).toBe(22)
    expect(trapRes.questPhiPoints).toBe(57)

    const missedRes = evaluateQuestAttempt(
      {
        action: "no_trade",
        confidencePct: 70,
        playbookTag: "Event Risk Pass",
        invalidationNote: "Post-event trend",
        timeframesViewed: ["htf", "mtf", "ltf"]
      },
      baseBlind,
      baseSealed
    )
    expect(missedRes.outcome).toBe("no_trade_missed")
    expect(missedRes.outcomeScore).toBe(8)
    expect(missedRes.questPhiPoints).toBe(Math.round((missedRes.processScore + missedRes.calibrationScore) * 0.6))
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test packages/shared/src/chartQuest.test.ts`
Expected: FAIL resolving `./chartQuest`.

- [ ] **Step 3: Implement `packages/shared/src/chartQuest.ts` and export from `packages/shared/src/index.ts`**

Implement all exported types and functions matching Spec §§4.2, 5.1, 5.2, 5.3:
- `validateSniperTicket`: enforce `confidencePct` integer `50..95` step 5; for `long`/`short`, check SL/TP directionality, `Math.abs(entry - sl) >= 0.15 * blind.atrLtfRebased`, limit `Math.abs(entry - 100.0) <= 2.0 * blind.atrLtfRebased`, return `plannedRr`.
- `evaluateQuestAttempt`: apply `halfSpread = (blind.spreadBps / 10000) * 100 * 0.5` adversely to entry and SL checks; scan `sealed.future1mBars` sequentially; resolve same-bar SL+TP collision as `sl`; compute `maeR`, `mfeR`, `fillBarTs`, `exitBarTs`, `brierScore`, `processScore (0..50)`, `calibrationScore (0..25)`, `outcomeScore (0..25)`, `compositeScore (0..100)`, and `questPhiPoints (0..60)`.
- `computeQuestSingleAttemptPhi`: `base = Math.round((processScore + calibrationScore) * 0.6)`; `bonus = (outcome === "tp" || (outcome === "expired" && simulatedR > 0) || outcome === "no_trade_good") ? Math.round(outcomeScore * 0.6) : 0`; clamp to `60`.
- `computeCalibrationBins`: bucket into `50-60`, `65-75`, `80-95` returning `count`, `avgPredictedPct`, `realizedHitPct`.
- Re-export `export * from "./chartQuest"` in `packages/shared/src/index.ts`.

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test packages/shared/src/chartQuest.test.ts`
Expected: All 4 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/chartQuest.ts packages/shared/src/chartQuest.test.ts packages/shared/src/index.ts
git commit -m "feat(shared): add chart quest 1m execution engine and dual-track scoring"
```

---

### Task 2: Gamification Engine Sync — Pure-Computed Quest ΦP, Separate Quest Streak + Auto-Consumed Freezes, Badges, & Weekly Challenge (`packages/shared`)

**Files:**
- Modify: `packages/shared/src/gamification.ts`
- Create: `packages/shared/src/gamificationQuests.test.ts`

**Interfaces:**
- Consumes: `GamificationChartQuestInput`, `computeQuestSingleAttemptPhi` from `packages/shared/src/chartQuest.ts`
- Produces:
  - Extended `GamificationUserInput`: optional `chartQuestAttempts?: GamificationChartQuestInput[]`
  - Extended `GamificationSummary`: `questStats: { totalCompleted: number; questStreak: number; longestQuestStreak: number; streakFreezesAvailable: number; rolling20Brier: number | null; avgProcessScore: number | null; todayDailyQuestDone: boolean }`
  - Extended `WeeklyChallengeRuleType`: adds `"chart_quest_week"`
  - New Daily Quest slot `daily_chart_quest` (+25 ΦP, actionPath `/app/quest`)
  - 3 new 5-tier badges: `blind_tape_reader` (`5/20/50/120/250`), `calibrated_mind` (`5/15/35/75/150` chronological checkpoints with rolling-20 Brier `<= 0.20`), `patience_sentinel` (`3/10/25/60/120`)

- [ ] **Step 1: Write failing tests in `packages/shared/src/gamificationQuests.test.ts`**

```ts
import { describe, expect, test } from "bun:test"
import { computeUserGamification, evaluateWeeklyChallenge } from "./gamification"
import type { GamificationChartQuestInput } from "./chartQuest"

function mkAttempt(overrides: Partial<GamificationChartQuestInput>): GamificationChartQuestInput {
  return {
    id: crypto.randomUUID(),
    scenarioId: crypto.randomUUID(),
    scenarioKind: "daily",
    activeDateKey: "2026-12-14",
    effectiveAt: "2026-12-14T10:00:00Z",
    processScore: 50,
    calibrationScore: 25,
    outcomeScore: 25,
    simulatedR: 2.5,
    outcome: "tp",
    brierScore: 0.04,
    timeframesCount: 3,
    ...overrides
  }
}

describe("gamification chart quest integration", () => {
  test("enforces 2 verified quests per UTC day cap and keeps main dailyStreak separate", () => {
    const attempts = [
      mkAttempt({ effectiveAt: "2026-12-14T08:00:00Z", processScore: 50, calibrationScore: 25, outcomeScore: 25 }),
      mkAttempt({ effectiveAt: "2026-12-14T09:00:00Z", scenarioKind: "campaign", activeDateKey: null, processScore: 40, calibrationScore: 20, outcomeScore: 0, outcome: "sl", simulatedR: -1 }),
      mkAttempt({ effectiveAt: "2026-12-14T10:00:00Z", scenarioKind: "campaign", activeDateKey: null, processScore: 20, calibrationScore: 10, outcomeScore: 0, outcome: "sl", simulatedR: -1 })
    ]
    const result = computeUserGamification({
      hasDiscord: false,
      hasTelegram: false,
      readResourceIds: [],
      trades: [],
      reviews: [],
      plans: [],
      chartQuestAttempts: attempts,
      now: new Date("2026-12-14T12:00:00Z")
    })
    expect(result.dailyStreak).toBe(0)
    expect(result.questStats.questStreak).toBe(1)
    expect(result.questStats.todayDailyQuestDone).toBe(true)
    const dailyQuestSlot = result.dailyQuests.find((q) => q.id === "daily_chart_quest")
    expect(dailyQuestSlot?.completed).toBe(true)
    expect(result.phiPoints).toBe(60 + 36 + 25)
  })

  test("skips UTC weekends and deterministically earns + auto-consumes 1 streak freeze after 5 weekdays", () => {
    const days = [
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-15"
    ]
    const attempts = days.map((d) =>
      mkAttempt({ activeDateKey: d, effectiveAt: `${d}T09:00:00Z` })
    )
    const result = computeUserGamification({
      hasDiscord: false,
      hasTelegram: false,
      readResourceIds: [],
      trades: [],
      reviews: [],
      plans: [],
      chartQuestAttempts: attempts,
      now: new Date("2026-12-15T12:00:00Z")
    })
    expect(result.questStats.questStreak).toBe(6)
    expect(result.questStats.streakFreezesAvailable).toBe(0)
  })

  test("unlocks calibrated_mind monotonically from rolling-20 Brier <= 0.20 without revoking", () => {
    const good25 = Array.from({ length: 25 }, (_, i) =>
      mkAttempt({
        effectiveAt: new Date(Date.UTC(2026, 10, 1 + i)).toISOString(),
        brierScore: 0.1
      })
    )
    const bad5 = Array.from({ length: 5 }, (_, i) =>
      mkAttempt({
        effectiveAt: new Date(Date.UTC(2026, 10, 26 + i)).toISOString(),
        brierScore: 0.9
      })
    )
    const result = computeUserGamification({
      hasDiscord: false,
      hasTelegram: false,
      readResourceIds: [],
      trades: [],
      reviews: [],
      plans: [],
      chartQuestAttempts: [...good25, ...bad5],
      now: new Date("2026-12-02T12:00:00Z")
    })
    const badge = result.badges.find((b) => b.id === "calibrated_mind")
    expect(badge?.unlocked).toBe(true)
    expect(badge?.currentTier).toBe(1)
  })

  test("evaluates chart_quest_week weekly challenge for attempts with processScore >= 70% (35/50) + calib", () => {
    const progress = evaluateWeeklyChallenge({
      ruleType: "chart_quest_week",
      target: 4,
      weekKey: "2026-W51",
      trades: [],
      plans: [],
      chartQuestAttempts: [
        mkAttempt({ effectiveAt: "2026-12-14T10:00:00Z", processScore: 45, calibrationScore: 25 }),
        mkAttempt({ effectiveAt: "2026-12-15T10:00:00Z", processScore: 20, calibrationScore: 10 })
      ]
    })
    expect(progress.progress).toBe(1)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test packages/shared/src/gamificationQuests.test.ts`
Expected: FAIL (`questStats` undefined / `chart_quest_week` not supported).

- [ ] **Step 3: Update `packages/shared/src/gamification.ts`**

Add `chartQuestAttempts?: GamificationChartQuestInput[]` to `GamificationUserInput` and `evaluateWeeklyChallenge` input:
- Group attempts by UTC day of `effectiveAt` (`claimedAt ?? createdAt`), sort descending by `computeQuestSingleAttemptPhi(a)`, take top 2/day toward `phiPoints` and `monthlyPoints`.
- Compute `questStreak`, `longestQuestStreak`, `streakFreezesAvailable` chronologically over distinct same-day daily quest completions (`scenarioKind === "daily" && activeDateKey === toDayKey(effectiveAt)`), skipping UTC weekends; every 5 consecutive weekday completions increments `freezes = Math.min(2, freezes + 1)`; each missed weekday consumes 1 freeze if available else resets streak. Never touch `dailyStreak`.
- Add `daily_chart_quest` (+25 ΦP, `actionPath: "/app/quest"`) to `dailyQuests`.
- Add 3 tiered badges (`blind_tape_reader`, `calibrated_mind`, `patience_sentinel`) using `buildTieredBadge()`.
- Support `ruleType: "chart_quest_week"` counting weekly attempts where `processScore + calibrationScore >= 53` (at least 70% of the 75-point Process+Calibration subtotal).

- [ ] **Step 4: Run shared test suite to verify zero regressions**

Run: `bun test packages/shared/src`
Expected: All existing and new tests PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/gamification.ts packages/shared/src/gamificationQuests.test.ts
git commit -m "feat(shared): integrate pure-computed chart quest XP, streak freezes, and badges"
```

---

### Task 3: PostgreSQL Schema & Bootstrap for Chart Quest Tables (`packages/db`)

**Files:**
- Create: `packages/db/src/questSchema.ts`
- Create: `packages/db/src/questBootstrap.ts`
- Create: `packages/db/src/questSchema.test.ts`
- Modify: `packages/db/src/schema.ts` (add `"broadcast_daily_quest"` to `botJobs.type` union)
- Modify: `packages/db/src/index.ts` (export `./questSchema` & `./questBootstrap`)
- Modify: `packages/db/src/bootstrap.ts` (invoke `ensureQuestTables` inside `ensureCoreExtensionTables`)

**Interfaces:**
- Consumes: `@phark/shared` types (`QuestBlindPayload`, `QuestSealedPayload`, `QuestKind`, `QuestStatus`, `QuestVisibility`, `QuestDifficulty`, `QuestSourceSurface`, `QuestAction`, `QuestOrderType`, `QuestOutcome`), `users`, `tradingPlaybooks` from `packages/db/src/schema.ts`
- Produces: Drizzle tables `chartQuestScenarios`, `chartQuestAttempts`, `chartQuestDebriefComments`, `chartQuestFunnelEvents`, `playbookQuestStudyCases`, `chartQuestBuildRequests`, `chartQuestCuratorViews`; Effect bootstrap `ensureQuestTables`

- [ ] **Step 1: Write failing schema verification test in `packages/db/src/questSchema.test.ts`**

```ts
import { describe, expect, test } from "bun:test"
import { getTableName } from "drizzle-orm"
import {
  chartQuestAttempts,
  chartQuestBuildRequests,
  chartQuestCuratorViews,
  chartQuestDebriefComments,
  chartQuestFunnelEvents,
  chartQuestScenarios,
  playbookQuestStudyCases
} from "./questSchema"

describe("questSchema", () => {
  test("defines all 7 quest tables with expected Postgres table names", () => {
    expect(getTableName(chartQuestScenarios)).toBe("chart_quest_scenarios")
    expect(getTableName(chartQuestAttempts)).toBe("chart_quest_attempts")
    expect(getTableName(chartQuestDebriefComments)).toBe("chart_quest_debrief_comments")
    expect(getTableName(chartQuestFunnelEvents)).toBe("chart_quest_funnel_events")
    expect(getTableName(playbookQuestStudyCases)).toBe("playbook_quest_study_cases")
    expect(getTableName(chartQuestBuildRequests)).toBe("chart_quest_build_requests")
    expect(getTableName(chartQuestCuratorViews)).toBe("chart_quest_curator_views")
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test packages/db/src/questSchema.test.ts`
Expected: FAIL resolving `./questSchema`.

- [ ] **Step 3: Implement `questSchema.ts`, `questBootstrap.ts`, and wire exports**

Define exact tables and indexes per Spec §7.1:
- `chart_quest_scenarios`: unique `slug`, unique `quest_number`, partial unique index on `active_date_key WHERE kind = 'daily'`, status `"draft" | "approved" | "scheduled" | "published" | "archived"`, `visibility`, `embed_enabled`, `embed_allowed_origins` (`jsonb`), `blind_payload` (`jsonb`), `sealed_payload` (`jsonb`).
- `chart_quest_attempts`: partial unique index `(scenario_id, user_id) WHERE user_id IS NOT NULL`, leaderboard index `(scenario_id, is_verified_official, composite_score DESC, brier_score ASC, created_at ASC)`, member index `(user_id, created_at DESC)`, IP Sybil index `(scenario_id, ip_hash, created_at DESC)`.
- `chart_quest_debrief_comments`, `chart_quest_funnel_events`, `playbook_quest_study_cases` (unique `(playbook_id, attempt_id)`), `chart_quest_build_requests`, `chart_quest_curator_views` (composite PK `(scenario_id, user_id)`).
- Write idempotent `CREATE TABLE IF NOT EXISTS` and `CREATE UNIQUE INDEX IF NOT EXISTS` statements in `questBootstrap.ts` (`ensureQuestTables`) and invoke it inside `ensureCoreExtensionTables`.
- Add `"broadcast_daily_quest"` to `botJobs.type` union in `packages/db/src/schema.ts`.

- [ ] **Step 4: Run test & typecheck**

Run: `bun test packages/db/src/questSchema.test.ts; bun run --filter @phark/db typecheck`
Expected: PASS and 0 TS errors.

- [ ] **Step 5: Commit**

```bash
git add packages/db/src/questSchema.ts packages/db/src/questBootstrap.ts packages/db/src/questSchema.test.ts packages/db/src/schema.ts packages/db/src/index.ts packages/db/src/bootstrap.ts
git commit -m "feat(db): add chart quest tables, indexes, and idempotent bootstrap"
```

---

### Task 4: Quest Security Primitives — HMAC Guest Claim, Telegram `initData`, & Strict CSP Builder (`apps/api`)

**Files:**
- Create: `apps/api/src/services/questSecurity.ts`
- Create: `apps/api/src/services/questSecurity.test.ts`
- Modify: `apps/api/src/services/config.ts` (add optional `turnstileSecretKey`, `telegramTmaShortName`)

**Interfaces:**
- Consumes: Node `node:crypto` (`createHmac`, `createHash`, `timingSafeEqual`), `AppConfigShape`
- Produces:
  - `signGuestClaimToken(payload: { attemptId: string; scenarioId: string; issuedAtMs: number }, secret: string): string`
  - `verifyGuestClaimToken(token: string, secret: string, nowMs?: number): { ok: true; attemptId: string; scenarioId: string; issuedAtMs: number } | { ok: false; reason: "malformed" | "invalid_sig" | "expired" }` (30-minute TTL = `1_800_000` ms)
  - `hashTokenSha256(raw: string): string`
  - `hashClientIp(ip: string, secret: string): string`
  - `verifyTelegramInitData(initDataRaw: string, botToken: string, nowSec?: number): { ok: true; telegramUserId: string; username: string | null } | { ok: false; reason: string }` (enforces `auth_date` freshness `<= 300s` and `HMAC_SHA256("WebAppData", botToken)`)
  - `sanitizeEmbedAllowedOrigins(origins: readonly string[] | null | undefined): string[] | null`
  - `buildEmbedFrameAncestorsCsp(embedEnabled: boolean, visibility: string, origins: readonly string[] | null | undefined): { allowed: boolean; csp: string }`
  - `verifyTurnstileIfConfigured(token: string | null | undefined, ip: string, secret: string | null): Promise<boolean>`

- [ ] **Step 1: Write failing security tests in `apps/api/src/services/questSecurity.test.ts`**

```ts
import { describe, expect, test } from "bun:test"
import { createHmac } from "node:crypto"
import {
  buildEmbedFrameAncestorsCsp,
  signGuestClaimToken,
  verifyGuestClaimToken,
  verifyTelegramInitData
} from "./questSecurity"

const SECRET = "test-secret-key-at-least-32-characters-long"

describe("questSecurity", () => {
  test("signs, verifies, rejects tampering, and expires guestClaimToken after 30 minutes", () => {
    const now = 1_700_000_000_000
    const token = signGuestClaimToken({ attemptId: "att-1", scenarioId: "sc-1", issuedAtMs: now }, SECRET)
    const valid = verifyGuestClaimToken(token, SECRET, now + 10_000)
    expect(valid.ok).toBe(true)
    expect(verifyGuestClaimToken(`${token}x`, SECRET, now + 10_000).ok).toBe(false)
    const expired = verifyGuestClaimToken(token, SECRET, now + 31 * 60_000)
    expect(expired).toEqual({ ok: false, reason: "expired" })
  })

  test("sanitizes embedAllowedOrigins against CSP injection and blocks disabled/member-only quests", () => {
    expect(buildEmbedFrameAncestorsCsp(false, "public", null)).toEqual({
      allowed: false,
      csp: "frame-ancestors 'none'"
    })
    expect(buildEmbedFrameAncestorsCsp(true, "member_only", null)).toEqual({
      allowed: false,
      csp: "frame-ancestors 'none'"
    })
    const safe = buildEmbedFrameAncestorsCsp(true, "public", [
      "https://partner.example.com",
      "https://evil.com; script-src 'unsafe-inline'",
      "http://insecure.com",
      "*"
    ])
    expect(safe.allowed).toBe(true)
    expect(safe.csp).toBe("frame-ancestors 'self' https://partner.example.com")
  })

  test("verifies valid Telegram WebApp initData and rejects stale auth_date > 300s", () => {
    const botToken = "123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11"
    const authDate = 1_700_000_000
    const userJson = JSON.stringify({ id: 998877, username: "arktrader" })
    const pairs = [`auth_date=${authDate}`, `user=${userJson}`].sort()
    const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest()
    const hash = createHmac("sha256", secretKey).update(pairs.join("\n")).digest("hex")
    const initData = `${pairs.join("&")}&hash=${hash}`

    const ok = verifyTelegramInitData(initData, botToken, authDate + 60)
    expect(ok).toEqual({ ok: true, telegramUserId: "998877", username: "arktrader" })
    expect(verifyTelegramInitData(initData, botToken, authDate + 301).ok).toBe(false)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test apps/api/src/services/questSecurity.test.ts`
Expected: FAIL resolving `./questSecurity`.

- [ ] **Step 3: Implement `questSecurity.ts` and add config keys in `config.ts`**

- Use domain-separated HMAC key (`HMAC_SHA256(secret, "phark:quest-claim:v1")`) and `timingSafeEqual`.
- Validate `embedAllowedOrigins` strictly with `new URL(raw)` requiring `url.protocol === "https:"`, no whitespace/semicolon/quote, no wildcard `*`, and normalizing to `url.origin` only; if an explicit array becomes empty after sanitization, fail closed (`frame-ancestors 'self'`).
- Add `turnstileSecretKey` (`TURNSTILE_SECRET_KEY`) and `telegramTmaShortName` (`TELEGRAM_TMA_SHORT_NAME`) as optional config values in `apps/api/src/services/config.ts`.

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test apps/api/src/services/questSecurity.test.ts`
Expected: All 3 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/services/questSecurity.ts apps/api/src/services/questSecurity.test.ts apps/api/src/services/config.ts
git commit -m "feat(api): add quest HMAC claim tokens, TMA initData auth, and strict embed CSP builder"
```

---

### Task 5: Public, Member, Embed Shell, & Debrief Quest API Routes + Gamification Sync (`apps/api`)

**Files:**
- Create: `apps/api/src/services/questService.ts`
- Create: `apps/api/src/routes/quests.ts`
- Create: `apps/api/src/routes/quests.test.ts`
- Modify: `apps/api/src/services/gamification.ts` (load lightweight `chartQuestAttempts` into `computeUserGamification` + `syncUserMilestonesEffect`)
- Modify: `apps/api/src/routes/gamification.ts` (load SQL-projected quest attempts into `getLeaderboardSnapshotEffect` without hydrating scenario JSONB)
- Modify: `apps/api/src/routes/challenges.ts` (add `chart_quest_week` template & pass quest attempts to `evaluateWeeklyChallenge`)
- Modify: `apps/api/src/routes/playbooks.ts` (return `questStudyCases` from `playbook_quest_study_cases` on playbook read)
- Modify: `apps/api/src/index.ts` (register `questRoutes`, dedicated sliding-window rate limiters for `/api/quests/*` & `/api/quests/*/submit`, allow `GET /api/embed/shell/q/*` framing override)

**Interfaces:**
- Consumes: `packages/db` quest tables, `packages/shared/src/chartQuest.ts`, `apps/api/src/services/questSecurity.ts`, `apps/api/src/services/gamification.ts` (`syncUserMilestonesEffect`, `invalidateGamificationCaches`)
- Produces:
  - Elysia plugin `questRoutes` mounting:
    - `GET /api/quests/public`
    - `GET /api/quests/:slug`
    - `POST /api/quests/:slug/submit`
    - `POST /api/quests/claim`
    - `GET /api/quests/:slug/stats`
    - `GET /api/quests/:slug/debrief` & `POST /api/quests/:slug/debrief`
    - `GET /api/quests/me/calibration`
    - `POST /api/quests/attempts/:attemptId/save-playbook`
    - `POST /api/quests/:slug/funnel`
    - `GET /api/embed/shell/q/:slug`
  - Helper `loadUserQuestAttemptsEffect(userId: string)` and `loadBulkQuestAttemptsEffect(userIds: readonly string[])` in `apps/api/src/services/questService.ts`

- [ ] **Step 1: Write failing route & anti-cheat tests in `apps/api/src/routes/quests.test.ts`**

Test critical invariants (using in-memory/mocked `DbService` layer or pure route handler tests matching `apps/api/src/routes/playbooks.test.ts` conventions):
1. `GET /api/quests/:slug` returns `blindPayload` and **never** contains keys `sealedPayload`, `future1mBars`, `futureLtfBars`, `realCutoffTs`, or real `symbol`.
2. `POST /api/quests/:slug/submit` marks a curator present in `chart_quest_curator_views` as `isVerifiedOfficial = false` and `questPhiPoints = 0`.
3. `POST /api/quests/:slug/submit` grants a `guestClaimToken` only on the first guest submit per `(scenarioId, ipHash)` and rejects second-attempt claim replay / double-claim in `POST /api/quests/claim`.
4. `GET /api/quests/:slug/debrief` returns `403` if caller has not submitted an attempt on `:slug`.
5. `GET /api/embed/shell/q/:slug` returns `403` + `frame-ancestors 'none'` when `embedEnabled = false` and returns dynamic `Content-Security-Policy: frame-ancestors ...` without `X-Frame-Options` when enabled.

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test apps/api/src/routes/quests.test.ts`
Expected: FAIL resolving `./quests`.

- [ ] **Step 3: Implement `questService.ts`, `routes/quests.ts`, and wire gamification/playbooks/challenges/index**

- Resolve caller identity from Better Auth session OR `Authorization: tma <initData>` header (mapping verified `telegram_user_id` → `users.id`).
- On `POST /api/quests/:slug/submit`:
  - Reject if `visibility === "member_only"` and unauthenticated; reject if authenticated user already has an attempt on `scenarioId` (`409`).
  - Enforce rate limit (15/min/IP) and optional Turnstile verification for guest submits.
  - Run `validateSniperTicket` + `evaluateQuestAttempt`, check `chart_quest_curator_views` for authenticated users (`isCuratorSpoiled`), compute `isVerifiedOfficial = Boolean(userId && !isCuratorSpoiled && !isClosedForOfficialLeaderboard)`.
  - For guests, check prior rows for `(scenarioId, ipHash)`: if count === 0, mint `guestClaimToken` and store `guestClaimTokenHash` + `guestClaimExpiresAt` (+30m).
  - Return reveal payload (`futureLtfBars`, fill/exit markers, unmask metadata, scorecard, cohort breakdown, percentile, optional `guestClaimToken`). Never mutate `trade_journals`.
  - For authenticated official attempts, invoke `invalidateGamificationCaches()` and `syncUserMilestonesEffect(userId)`.
- On `GET /api/embed/shell/q/:slug`: load the SPA shell HTML from `WEB_DIST_INDEX_PATH` if configured, otherwise fetch `${config.webUrl}/` (cached 60s in memory), strip `x-frame-options`, and set dynamic `content-security-policy` from `buildEmbedFrameAncestorsCsp`.
- Wire `loadUserQuestAttemptsEffect` / `loadBulkQuestAttemptsEffect` into `services/gamification.ts`, `routes/gamification.ts`, and `routes/challenges.ts`.
- Wire `playbook_quest_study_cases` read in `routes/playbooks.ts`.

- [ ] **Step 4: Run API tests & typecheck**

Run: `bun test apps/api/src; bun run --filter @phark/api typecheck`
Expected: All tests PASS and 0 TS errors.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/services/questService.ts apps/api/src/routes/quests.ts apps/api/src/routes/quests.test.ts apps/api/src/services/gamification.ts apps/api/src/routes/gamification.ts apps/api/src/routes/challenges.ts apps/api/src/routes/playbooks.ts apps/api/src/index.ts
git commit -m "feat(api): add chart quest routes, dynamic embed shell, and gamification sync"
```

---

### Task 6: Centralized Curator Desk API (`/api/admin/quests/*`), Internal Ingest/Poller Routes, & `00:00 UTC` Cron (`apps/api`)

**Files:**
- Create: `apps/api/src/routes/admin/quests.ts`
- Create: `apps/api/src/routes/questsInternal.ts`
- Create: `apps/api/src/services/questScheduler.ts`
- Create: `apps/api/src/routes/admin/quests.test.ts`
- Modify: `apps/api/src/routes/admin.ts` (mount `adminQuestRoutes`)
- Modify: `apps/api/src/index.ts` (mount `questsInternalRoutes`, start `questScheduler` interval)

**Interfaces:**
- Consumes: `requireMentor` from `apps/api/src/middleware/session.ts`, `ARK_INGEST_SECRET` verification pattern from `apps/api/src/routes/watchInternal.ts`, `JobQueueService` (`broadcast_daily_quest`)
- Produces:
  - `adminQuestRoutes` (`requireMentor`): `GET /api/admin/quests`, `GET /api/admin/quests/:id` (upserts `chart_quest_curator_views`), `PATCH /api/admin/quests/:id`, `DELETE /api/admin/quests/:id`, `POST /api/admin/quests/build-requests`, `GET /api/admin/quests/build-requests`, `GET /api/admin/quests/:id/funnel`
  - `questsInternalRoutes` (`x-ingest-token` / `ARK_INGEST_SECRET`): `POST /api/internal/quests/drafts`, `GET /api/internal/quests/build-requests`, `PATCH /api/internal/quests/build-requests/:id`
  - `promoteDailyQuestForDateEffect(utcDateKey: string)`: advisory-locked (`pg_try_advisory_lock(884209)`) promotion choosing `scheduled` for `utcDateKey` → oldest `approved` draft → oldest `draft`, assigns next `questNumber`, sets `status = "published"`, and enqueues `broadcast_daily_quest` job

- [ ] **Step 1: Write failing tests in `apps/api/src/routes/admin/quests.test.ts`**

Test:
1. `promoteDailyQuestForDateEffect` strictly prioritizes `scheduled(today)` > `approved` > `draft` and is idempotent if a published daily quest for `utcDateKey` already exists.
2. `GET /api/admin/quests/:id` records `(scenarioId, curatorUserId)` in `chart_quest_curator_views`.
3. `POST /api/internal/quests/drafts` rejects missing/wrong `x-ingest-token` with `401`.

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test apps/api/src/routes/admin/quests.test.ts`
Expected: FAIL resolving `./quests`.

- [ ] **Step 3: Implement `routes/admin/quests.ts`, `routes/questsInternal.ts`, `services/questScheduler.ts`, and mount**

- Use `requireMentor` on all `/api/admin/quests/*` endpoints.
- Validate `embedAllowedOrigins` with `sanitizeEmbedAllowedOrigins` on `PATCH /api/admin/quests/:id`.
- Aggregate `chart_quest_funnel_events` by `eventType` and `embedHost` in `GET /api/admin/quests/:id/funnel`.
- Schedule `promoteDailyQuestForDateEffect` check every 60s inside `apps/api/src/index.ts` (advisory-locked, idempotent on UTC date rollover).

- [ ] **Step 4: Run tests & typecheck**

Run: `bun test apps/api/src/routes/admin/quests.test.ts; bun run --filter @phark/api typecheck`
Expected: PASS and 0 TS errors.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/routes/admin/quests.ts apps/api/src/routes/questsInternal.ts apps/api/src/services/questScheduler.ts apps/api/src/routes/admin/quests.test.ts apps/api/src/routes/admin.ts apps/api/src/index.ts
git commit -m "feat(api): add mentor quest curation API, internal build queue, and 00:00 UTC auto-publish"
```

---

### Task 7: Dynamic OpenGraph Teaser & Spoiler-Free Result Cards + Caddy Routing (`apps/api` & `Caddyfile`)

**Files:**
- Modify: `apps/api/src/routes/og.ts`
- Create: `apps/api/src/routes/ogQuests.test.ts`
- Modify: `Caddyfile`

**Interfaces:**
- Consumes: `sharp` SVG→PNG pipeline & `withOgRenderSlot` in `apps/api/src/routes/og.ts`, `chartQuestScenarios`, `chartQuestAttempts`
- Produces:
  - `GET /api/og/page/q/:slug` (HTML with dynamic OG meta tags pointing to `/api/og/quest/:slug.png` — or `/api/og/quest-result/:attemptId.png` when `?r=<attemptId>` is present)
  - `GET /api/og/quest/:slug.png` (`1200×630` dark/gold teaser card: Quest number/title, "Blind MTF Drill", participant count — zero ticker/direction spoilers)
  - `GET /api/og/quest-result/:attemptId.png` (`1200×630` dark/gold spoiler-free personal result card: Quest #, Process Score `/100`, Simulated R, MTF `3/3`, Brier calibration — zero ticker/direction spoilers)
  - `Caddyfile` updates: add `/q/*` to `@journalCrawler`; add `handle /embed/q/*` rewriting to `/api/embed/shell{path}` → `api:3001` (preserving dynamic CSP from API, omitting static `X-Frame-Options`); add `handle /tma/*` setting `Content-Security-Policy "frame-ancestors https://web.telegram.org https://*.telegram.org"` and `-X-Frame-Options`.

- [ ] **Step 1: Write failing OG spoiler-safety tests in `apps/api/src/routes/ogQuests.test.ts`**

Test that the generated teaser SVG and result SVG strings:
1. Include quest number/title, Process Score, and R-Multiple.
2. Never contain the real `symbol` (e.g. `XAUUSD`), real date, or user's direction (`LONG`/`SHORT`) so sharing on X/Discord/Telegram never spoils the puzzle.

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test apps/api/src/routes/ogQuests.test.ts`
Expected: FAIL resolving helper exports.

- [ ] **Step 3: Implement quest OG renderers in `apps/api/src/routes/og.ts` and update `Caddyfile`**

Export `renderQuestTeaserSvg(...)` and `renderQuestResultSvg(...)` alongside the 3 routes in `og.ts`, reusing the LRU cache and `withOgRenderSlot` concurrency cap. Update `Caddyfile` blocks cleanly while keeping `X-Frame-Options "SAMEORIGIN"` on all other routes.

- [ ] **Step 4: Run test & typecheck**

Run: `bun test apps/api/src/routes/ogQuests.test.ts; bun run --filter @phark/api typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/routes/og.ts apps/api/src/routes/ogQuests.test.ts Caddyfile
git commit -m "feat(og,caddy): add spoiler-free quest OG cards and scoped embed/TMA framing routes"
```

---

### Task 8: `ark-watch` 4-Layer Blind MTF Quest Pack Builder & On-Demand Poller (`d:\remote\ARK\ark-watch`)

**Files:**
- Create: `d:\remote\ARK\ark-watch\arkwatch\quests\__init__.py`
- Create: `d:\remote\ARK\ark-watch\arkwatch\quests\blinding.py`
- Create: `d:\remote\ARK\ark-watch\arkwatch\quests\pack_builder.py`
- Create: `d:\remote\ARK\ark-watch\arkwatch\quests\poller.py`
- Create: `d:\remote\ARK\ark-watch\tests\unit\test_quest_pack_builder.py`

**Interfaces:**
- Consumes: `arkwatch/fetchers/fmp_prices.py` (`fetch_fmp_intraday_extended`), `arkwatch/db.py` (`instrument_prices`, `events`), `arkhub` internal routes `POST /api/internal/quests/drafts`, `GET /api/internal/quests/build-requests`, `PATCH /api/internal/quests/build-requests/:id` via `ARK_INGEST_SECRET`
- Produces:
  - `build_blind_and_sealed_payload(symbol, asset_class, cutoff_utc, bars_1m, bars_ltf, bars_mtf, bars_htf, horizon_minutes=240, macro_event=None) -> tuple[dict, dict]`
  - `classify_optimal_regime(future_1m_bars, atr_ltf) -> str` (`"directional_long" | "directional_short" | "no_trade_trap"`)
  - CLI entrypoint `python -m arkwatch.quests.pack_builder --count 10` (targets ~25% `no_trade_trap` mix)
  - Poller entrypoint `python -m arkwatch.quests.poller --interval 30`

- [ ] **Step 1: Write failing Python unit tests in `d:\remote\ARK\ark-watch\tests\unit\test_quest_pack_builder.py`**

```python
from datetime import datetime, timezone
from arkwatch.quests.blinding import build_blind_and_sealed_payload, classify_optimal_regime


def test_rebase_cutoff_to_100_and_preserve_weekday_utc_hour():
    cutoff = datetime(2025, 3, 19, 13, 30, tzinfo=timezone.utc)
    ts_cut = int(cutoff.timestamp())
    bars_1m = [
        {"t": ts_cut - 120, "o": 2000.0, "h": 2005.0, "l": 1998.0, "c": 2002.0, "v": 10},
        {"t": ts_cut - 60, "o": 2002.0, "h": 2004.0, "l": 1999.0, "c": 2000.0, "v": 12},
        {"t": ts_cut + 60, "o": 2000.0, "h": 2099.0, "l": 1995.0, "c": 2080.0, "v": 90},
    ]
    bars_htf = [
        {"t": ts_cut - 3600, "o": 2000.0, "h": 2099.0, "l": 1995.0, "c": 2080.0, "v": 112}
    ]
    blind, sealed = build_blind_and_sealed_payload(
        symbol="XAUUSD",
        asset_class="commodities",
        cutoff_utc=cutoff,
        bars_1m=bars_1m,
        bars_ltf=bars_1m[:2],
        bars_mtf=bars_htf,
        bars_htf=bars_htf,
        horizon_minutes=60,
    )
    assert blind["ltfBars"][-1]["c"] == 100.0
    assert blind["htfBars"][-1]["h"] <= 100.25
    assert blind["htfBars"][-1]["c"] == 100.0
    shifted = datetime.fromtimestamp(blind["cutoffSyntheticTs"], tz=timezone.utc)
    assert shifted.year == 2400
    assert shifted.weekday() == cutoff.weekday()
    assert (shifted.hour, shifted.minute) == (cutoff.hour, cutoff.minute)
    assert "symbol" not in blind
    assert sealed["symbol"] == "XAUUSD"
    assert len(sealed["future1mBars"]) == 1


def test_classify_optimal_regime_detects_chop_trap():
    chop_bars = [
        {"t": 60, "o": 100.0, "h": 101.2, "l": 98.8, "c": 100.1, "v": 10},
        {"t": 120, "o": 100.1, "h": 101.1, "l": 98.9, "c": 99.9, "v": 10},
    ]
    assert classify_optimal_regime(chop_bars, atr_ltf=1.0) == "no_trade_trap"
```

- [ ] **Step 2: Run pytest to verify it fails**

Run (in `d:\remote\ARK\ark-watch`): `.venv\Scripts\pytest.exe tests/unit/test_quest_pack_builder.py -v`
Expected: FAIL (`ModuleNotFoundError: No module named 'arkwatch.quests'`).

- [ ] **Step 3: Implement `blinding.py`, `pack_builder.py`, and `poller.py`**

- `blinding.py`:
  - Compute `scale_factor = 100.0 / real_cutoff_close`; linearly scale all OHLC across `htfBars`, `mtfBars`, `ltfBars`, `futureLtfBars`, `future1mBars`.
  - Compute exact week-aligned timestamp offset into year `2400` (`delta_days` multiple of 7) preserving weekday and UTC hour/minute 100%.
  - Reconstruct the rightmost in-progress `htfBars[-1]` and `mtfBars[-1]` strictly from `bars_1m` with `t <= ts_cut` so future highs/lows/closes can NEVER leak into higher timeframes.
  - `classify_optimal_regime`: label `no_trade_trap` if neither side reaches `>= 1.5 * atr_ltf` cleanly before first sweeping `>= 1.0 * atr_ltf` adversely.
- `pack_builder.py`: pull historical windows from `fmp_prices.py` + `instrument_prices` + `events`, balance ~75% directional / ~25% `no_trade_trap`, POST to `ARKHUB_URL/api/internal/quests/drafts` with `x-ingest-token`.
- `poller.py`: poll `GET /api/internal/quests/build-requests`, build requested custom `{symbol, cutoffUtc, horizonMinutes}`, POST draft, and PATCH request status `completed`/`failed`.

- [ ] **Step 4: Run pytest to verify it passes**

Run (in `d:\remote\ARK\ark-watch`): `.venv\Scripts\pytest.exe tests/unit/test_quest_pack_builder.py -v`
Expected: Both tests PASS.

- [ ] **Step 5: Commit (in `ark-watch`)**

```bash
git add arkwatch/quests tests/unit/test_quest_pack_builder.py
git commit -m "feat(quests): add 4-layer blind MTF pack builder and build-request poller"
```

---

### Task 9: Frontend Interactive Blind MTF Chart & Sniper Ticket Components (`apps/web`)

**Files:**
- Modify: `apps/web/package.json` (add `lightweight-charts` v5)
- Modify: `packages/shared/src/i18n.ts` (add EN & ID quest dictionary namespace `quest`)
- Create: `apps/web/src/lib/api/quests.ts`
- Create: `apps/web/src/components/quest/questFlowState.ts`
- Create: `apps/web/src/components/quest/questFlowState.test.ts`
- Create: `apps/web/src/components/quest/BlindMtfChart.tsx`
- Create: `apps/web/src/components/quest/SniperTicketPanel.tsx`
- Create: `apps/web/src/components/quest/ReplayRevealControls.tsx`
- Create: `apps/web/src/components/quest/QuestScorecardHub.tsx`

**Interfaces:**
- Consumes: `@phark/shared` `chartQuest` types & `validateSniperTicket`, `lightweight-charts` v5, `apps/web/src/lib/api/http.ts`
- Produces:
  - API client `questsApi` supporting `mode: "default" | "embed" | "tma"` (`embed` strictly uses `credentials: "omit"`, `tma` attaches `Authorization: tma <initData>`)
  - Reusable quest UI suite (`BlindMtfChart`, `SniperTicketPanel`, `ReplayRevealControls`, `QuestScorecardHub`) shared identically by `/q/:slug`, `/embed/q/:slug`, `/tma/quest`, and `/app/quest`
  - Pure state helpers in `questFlowState.ts` (2-second TF dwell tracker, live R:R preview, replay playback state machine, spoiler-free share text builder)

- [ ] **Step 1: Install `lightweight-charts` in `apps/web` and write failing state tests in `questFlowState.test.ts`**

Run: `bun --cwd apps/web add lightweight-charts`

Write `apps/web/src/components/quest/questFlowState.test.ts`:
```ts
import { describe, expect, test } from "bun:test"
import { buildSpoilerFreeShareText, recordTfDwell, shouldInstantReveal } from "./questFlowState"

describe("questFlowState", () => {
  test("counts a timeframe as viewed only after >= 2000ms dwell", () => {
    let state = { viewed: new Set<string>(["ltf"]), activeTf: "ltf", enteredAtMs: 0 }
    state = recordTfDwell(state, "htf", 1500)
    expect(state.viewed.has("htf")).toBe(false)
    state = recordTfDwell(state, "mtf", 3600)
    expect(state.viewed.has("htf")).toBe(true)
  })

  test("formats spoiler-free share copy with zero ticker or direction strings", () => {
    const text = buildSpoilerFreeShareText({
      questLabel: "Quest #042",
      slug: "daily-042",
      simulatedR: 2.1,
      processScore: 92,
      timeframesCount: 3,
      questStreak: 14,
      origin: "https://ark.srikresna.tech"
    })
    expect(text).toContain("Quest #042")
    expect(text).toContain("+2.1R")
    expect(text).toContain("MTF 3/3")
    expect(text).not.toMatch(/XAUUSD|LONG|SHORT/i)
  })

  test("honors prefers-reduced-motion with instant reveal", () => {
    expect(shouldInstantReveal(true)).toBe(true)
    expect(shouldInstantReveal(false)).toBe(false)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test apps/web/src/components/quest/questFlowState.test.ts`
Expected: FAIL resolving `./questFlowState`.

- [ ] **Step 3: Implement API client, state helpers, i18n keys, and the 4 quest UI components**

- `BlindMtfChart.tsx`: `lightweight-charts` v5 dark/light ΦARK gold/monochrome candles, HTF/MTF/LTF pill switcher with 2s dwell tracking, toggleable Volume & EMA 20/50 + Session bands, draggable Entry/SL/TP price lines with shaded emerald/rose R-Box and live R:R pill, and bar-by-bar replay appending `futureLtfBars` at 4–8 bars/s with fill/MAE/exit markers.
- `SniperTicketPanel.tsx`: `LONG` / `SHORT` / `WAIT (NO-TRADE)` tabs, Market/Limit selector, Setup/Playbook tag chips, Invalidation Trigger input, numeric Confidence slider (`50%–95%`), and Lock & Reveal button (zero countdown timer).
- `ReplayRevealControls.tsx`: Pause/Play, 1×/2× speed, Scrub slider, Skip button, and MAE drawdown callout.
- `QuestScorecardHub.tsx`: Process-first scorecard (`Process & Calibration` → `ΦP` → `Simulated R & MAE`), Unmask card (Ticker, Date, Regime, Macro Catalyst, Mentor Note), Cohort Breakdown bar, Official Per-Quest Leaderboard + Guest Percentile, Spoiler-Gated Debrief comments, Spoiler-Free Share & Copy `<iframe>` Embed modal, 1-click Save Study Case to Playbook (members), and Claim ΦP CTA (guests).

- [ ] **Step 4: Run test & web typecheck**

Run: `bun test apps/web/src/components/quest/questFlowState.test.ts; bun run --filter @phark/web typecheck`
Expected: PASS and 0 TS errors.

- [ ] **Step 5: Commit**

```bash
git add apps/web/package.json bun.lock packages/shared/src/i18n.ts apps/web/src/lib/api/quests.ts apps/web/src/components/quest
git commit -m "feat(web): build interactive Blind MTF chart, sniper ticket, replay reveal, and scorecard UI"
```

---

### Task 10: Public, Member Arena, Stateless Embed, Telegram Mini App, Playbook Study Cases, & Admin Quest Desk Pages (`apps/web`)

**Files:**
- Create: `apps/web/src/pages/PublicQuestHubPage.tsx`
- Create: `apps/web/src/pages/PublicQuestPage.tsx`
- Create: `apps/web/src/pages/EmbedQuestPage.tsx`
- Create: `apps/web/src/pages/TmaQuestPage.tsx`
- Create: `apps/web/src/pages/MemberQuestPage.tsx`
- Create: `apps/web/src/pages/AdminQuestsPage.tsx`
- Modify: `apps/web/src/App.tsx` (lazy-load all 6 pages on `/q`, `/q/:slug`, `/embed/q/:slug`, `/tma/quest`, `/tma/quest/:slug`, `/app/quest`, `/app/quest/:slug`, `/admin/quests`)
- Modify: `apps/web/src/components/AppShell.tsx` (add `Daily Quest` nav item under Community Arena and `Quests` under Mentor/Admin nav)
- Modify: `apps/web/src/pages/PlaybooksPage.tsx` (render `Quest Study Cases` section per playbook)

**Interfaces:**
- Consumes: `apps/web/src/components/quest/*`, `questsApi`, `useApp()`, `MilestoneCelebration` (via `queryClient.invalidateQueries({ queryKey: ["gamification"] })`)
- Produces: Full routed UX across all 6 surfaces + automatic `?claim=<token>` promotion post-auth on `/q/:slug` + `postMessage` resize/completed emitter in `EmbedQuestPage.tsx` + `window.Telegram.WebApp` initData/start_param wiring in `TmaQuestPage.tsx`

- [ ] **Step 1: Implement all 6 page components and wire routes/navigation**

- `PublicQuestPage.tsx`: auto-detects session if logged in; persists any `?claim=<token>` (or freshly minted `guestClaimToken`) in `sessionStorage` before redirecting to `/auth/login` or `/auth/register` so Discord OAuth/Email OTP redirects preserve it; once authenticated, immediately calls `POST /api/quests/claim`, clears `sessionStorage` and the query param, invalidates `["gamification"]`, and shows a confirmation toast.
- `EmbedQuestPage.tsx`: strictly uses `questsApi("embed")` (`credentials: "omit"`), supports `?theme=dark|light&lang=en|id`, emits `{ source: "phark-quest", type: "resize", height }` via `ResizeObserver` and `{ source: "phark-quest", type: "completed", slug, processScore }`, and opens Claim/Debrief CTA via `target="_blank" rel="noopener noreferrer"` to `${origin}/q/${slug}?claim=${token}`.
- `TmaQuestPage.tsx`: reads `window.Telegram?.WebApp?.initData` and `initDataUnsafe?.start_param` (`tgWebAppStartParam`), calls `questsApi("tma", initData)` so linked Telegram users play seamlessly with zero login wall.
- `MemberQuestPage.tsx`: wraps the quest flow with member's 30-day **Calibration Curve** (predicted vs. realized Recharts chart), Quest Streak + Streak Freezes badge, and history of completed quests.
- `AdminQuestsPage.tsx`: centralized Mentor/Admin desk with Draft Queue (approve/edit mentor note/schedule/archive), Preview modal (with explicit warning that preview excludes curator from official leaderboard), On-Demand Custom Campaign Builder (`symbol`, `cutoffUtc`, `horizonMinutes`, `slug`, `visibility`, `embedEnabled`, `embedAllowedOrigins`, copy `<iframe>` snippet), and per-quest Marketing Funnel table (`views → submits → claims → registrations` broken down by `embedHost`).
- `PlaybooksPage.tsx`: displays saved `questStudyCases` (unmasked symbol, date, regime, user R/Process score, lesson note, link back to `/app/quest/:slug`).

- [ ] **Step 2: Verify TypeScript compilation and production Vite bundle build**

Run: `bun run --filter @phark/web typecheck; bun run --filter @phark/web build`
Expected: 0 TS errors; `lightweight-charts` emitted in lazy-loaded quest chunk, not the initial landing bundle.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/pages/PublicQuestHubPage.tsx apps/web/src/pages/PublicQuestPage.tsx apps/web/src/pages/EmbedQuestPage.tsx apps/web/src/pages/TmaQuestPage.tsx apps/web/src/pages/MemberQuestPage.tsx apps/web/src/pages/AdminQuestsPage.tsx apps/web/src/App.tsx apps/web/src/components/AppShell.tsx apps/web/src/pages/PlaybooksPage.tsx
git commit -m "feat(web): add public, embed, TMA, member arena, playbook study cases, and admin quest pages"
```

---

### Task 11: Discord & Telegram Calm Daily Quest Digest + `/quest` Command (`apps/bot`)

**Files:**
- Modify: `apps/bot/src/config.ts` (add optional `telegramTmaShortName`)
- Modify: `apps/bot/src/telegram/services.ts` (pass `chartQuestAttempts` into `syncUserGamificationFromBot`)
- Modify: `apps/bot/src/telegram/commands.ts` (add `/quest` command returning private-chat `web_app` button → `/tma/quest`)
- Modify: `apps/bot/src/telegram/scheduler.ts` & `apps/bot/src/worker.ts` (handle `broadcast_daily_quest` job)
- Modify: `apps/bot/src/discord.ts` (add `/quest` slash command + rich Embed with OG teaser image & `ButtonStyle.Link` + broadcast handler)
- Create: `apps/bot/src/questBroadcast.test.ts`

**Interfaces:**
- Consumes: `chartQuestScenarios`, `chartQuestAttempts`, `botJobs` (`broadcast_daily_quest`), `BotConfigShape`
- Produces: `buildTelegramQuestButtons(opts: { isGroupChat: boolean; slug: string; webUrl: string; botUsername: string; tmaShortName: string | null })` ensuring Telegram group digests NEVER emit `web_app` buttons

- [ ] **Step 1: Write failing bot button & command tests in `apps/bot/src/questBroadcast.test.ts`**

```ts
import { describe, expect, test } from "bun:test"
import { buildTelegramQuestButtons } from "./telegram/commands"

describe("buildTelegramQuestButtons", () => {
  test("uses BotFather Direct Link url button in group chat when short name configured, never web_app", () => {
    const buttons = buildTelegramQuestButtons({
      isGroupChat: true,
      slug: "daily-042",
      webUrl: "https://ark.srikresna.tech",
      botUsername: "phark_bot",
      tmaShortName: "quest"
    })
    expect(buttons.some((b) => "web_app" in b)).toBe(false)
    expect(buttons[0]).toEqual({
      text: "Play Daily Quest in Telegram",
      url: "https://t.me/phark_bot/quest?startapp=daily-042"
    })
  })

  test("falls back to public web URL in group chat when short name unset", () => {
    const buttons = buildTelegramQuestButtons({
      isGroupChat: true,
      slug: "daily-042",
      webUrl: "https://ark.srikresna.tech",
      botUsername: "phark_bot",
      tmaShortName: null
    })
    expect(buttons[0]).toEqual({
      text: "Open Daily Quest",
      url: "https://ark.srikresna.tech/q/daily-042"
    })
  })

  test("uses native web_app button in private chat", () => {
    const buttons = buildTelegramQuestButtons({
      isGroupChat: false,
      slug: "daily-042",
      webUrl: "https://ark.srikresna.tech",
      botUsername: "phark_bot",
      tmaShortName: null
    })
    expect(buttons[0]).toEqual({
      text: "Launch Blind MTF Quest",
      web_app: { url: "https://ark.srikresna.tech/tma/quest/daily-042" }
    })
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test apps/bot/src/questBroadcast.test.ts`
Expected: FAIL resolving `buildTelegramQuestButtons`.

- [ ] **Step 3: Implement bot quest commands, digest worker handler, and gamification sync**

- Export `buildTelegramQuestButtons` and wire `/quest` in `apps/bot/src/telegram/commands.ts`.
- Load user's compact `chartQuestAttempts` inside `syncUserGamificationFromBot` (`apps/bot/src/telegram/services.ts`) so Telegram `/status` and milestone DMs reflect Quest ΦP, Quest Streak, and new badges.
- Handle `broadcast_daily_quest` in `apps/bot/src/worker.ts` posting a single calm daily digest to configured Telegram group (using `buildTelegramQuestButtons({ isGroupChat: true, ... })`) and Discord channel (rich `EmbedBuilder` with `/api/og/quest/:slug.png` + `ActionRowBuilder` `ButtonStyle.Link`).
- Add `/quest` slash command to `slashDefinitions` in `apps/bot/src/discord.ts`.

- [ ] **Step 4: Run full monorepo verification (`test`, `typecheck`, `build`)**

Run: `bun test apps/bot/src/questBroadcast.test.ts; bun run test; bun run typecheck; bun run build`
Expected: All workspace unit/integration tests, typechecks, and production builds PASS with 0 errors.

- [ ] **Step 5: Commit**

```bash
git add apps/bot/src/config.ts apps/bot/src/telegram/services.ts apps/bot/src/telegram/commands.ts apps/bot/src/telegram/scheduler.ts apps/bot/src/worker.ts apps/bot/src/discord.ts apps/bot/src/questBroadcast.test.ts
git commit -m "feat(bot): add daily quest digest broadcasts, Telegram Direct Link/TMA buttons, and Discord /quest"
```
