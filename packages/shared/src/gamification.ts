import type {
  PlanBias,
  PlanPeriodType,
  PlanReviewOutcome,
  TradeMetadata
} from "./schemas"
import {
  computeQuestSingleAttemptPhi,
  type GamificationChartQuestInput
} from "./chartQuest"

export interface PhiRankDefinition {
  level: number
  roman: string
  key: string
  name: string
  minPoints: number
  taglineId: string
  taglineEn: string
}

export const PHI_RANKS: readonly PhiRankDefinition[] = [
  {
    level: 1,
    roman: "I",
    key: "initiate",
    name: "Initiate",
    minPoints: 0,
    taglineId: "Membangun fondasi jurnal, plan harian, & observasi Time & Price.",
    taglineEn: "Building the foundations of journaling, daily plans, and Time & Price observation."
  },
  {
    level: 2,
    roman: "II",
    key: "observer",
    name: "Observer",
    minPoints: 2500,
    taglineId: "Konsisten menyusun plan top-down & review akhir hari secara objektif.",
    taglineEn: "Consistently building top-down plans and objective after-day reviews."
  },
  {
    level: 3,
    roman: "III",
    key: "apprentice",
    name: "Apprentice",
    minPoints: 8500,
    taglineId: "Aktif mengevaluasi eksekusi bersama mentor dengan kepatuhan plan yang jelas.",
    taglineEn: "Actively refining executions with mentor feedback and clear plan adherence."
  },
  {
    level: 4,
    roman: "IV",
    key: "tactician",
    name: "Tactician",
    minPoints: 22000,
    taglineId: "Eksekusi presisi berbasis narasi, konfluensi, dan kesabaran No-Trade terjaga.",
    taglineEn: "Precision execution backed by narrative, confluence, and No-Trade patience."
  },
  {
    level: 5,
    roman: "V",
    key: "architect",
    name: "Architect",
    minPoints: 48000,
    taglineId: "Konsistensi jangka panjang, akurasi plan tinggi, dan teladan disiplin komunitas.",
    taglineEn: "Long-term consistency, high plan accuracy, and a discipline benchmark for the desk."
  },
  {
    level: 6,
    roman: "VI",
    key: "sovereign",
    name: "Sovereign Φ",
    minPoints: 95000,
    taglineId: "Penguasaan penuh atas proses, risiko, plan top-down, dan ketenangan eksekusi.",
    taglineEn: "Complete mastery of process, risk discipline, top-down planning, and execution composure."
  }
] as const

export const BADGE_TIER_META = [
  { level: 1, roman: "I", name: "Bronze" },
  { level: 2, roman: "II", name: "Silver" },
  { level: 3, roman: "III", name: "Gold" },
  { level: 4, roman: "IV", name: "Obsidian" },
  { level: 5, roman: "V", name: "Sovereign Φ" }
] as const

export interface GamificationTradeInput {
  id: string
  openedAt: Date | string
  rMultiple: number | null
  reviewStatus: string
  metadata: TradeMetadata | null
  chartPhases: string[]
}

export interface GamificationReviewInput {
  id: string
  journalId: string
  disciplineScore: number
  createdAt: Date | string
}

export interface GamificationPlanInput {
  id: string
  periodType: PlanPeriodType
  periodKey: string
  symbol: string
  bias: PlanBias
  version: number
  reviewOutcome: PlanReviewOutcome
  createdAt: Date | string
  reviewedAt: Date | string | null
  keyLevels?: string | null
  invalidation?: string | null
  executionTrigger?: string | null
}

export interface GamificationCommunityActivityInput {
  todayPlanAndReviewCount: number
  todayUserParticipated: boolean
  weekPlanAndJournalCount: number
  weekUserParticipated: boolean
  activeMemberCount: number
}

export interface GamificationChallengeRewardInput {
  rewardPoints: number
  completedInCurrentMonth: boolean
}

export interface GamificationUserInput {
  hasDiscord: boolean
  hasTelegram: boolean
  readResourceIds: string[]
  resourceReadDates?: Record<string, string>
  totalAvailableResources?: number
  trades: GamificationTradeInput[]
  reviews: GamificationReviewInput[]
  plans?: GamificationPlanInput[]
  communityActivity?: GamificationCommunityActivityInput
  completedChallengeRewards?: GamificationChallengeRewardInput[]
  chartQuestAttempts?: GamificationChartQuestInput[]
  now?: Date
}

export type BadgeCategory = "process" | "plan" | "sniper" | "community"

export type BadgeIconKey =
  | "book"
  | "stack"
  | "shield"
  | "crown"
  | "brain"
  | "globe"
  | "compass"
  | "chat"
  | "target"
  | "flame"
  | "check"
  | "pause"
  | "refresh"
  | "eye"
  | "crosshair"
  | "users"

export interface BadgeTierStep {
  level: number
  roman: string
  name: string
  target: number
  rewardPoints: number
  completed: boolean
}

export interface GamificationBadgeResult {
  id: string
  category: BadgeCategory
  titleId: string
  titleEn: string
  descriptionId: string
  descriptionEn: string
  icon: BadgeIconKey
  unlocked: boolean
  isMaxed: boolean
  currentTier: number
  maxTier: number
  currentTierRoman: string | null
  currentTierName: string | null
  metricValue: number
  progress: number
  target: number
  rewardPoints: number
  nextRewardPoints: number
  earnedPoints: number
  tiers: BadgeTierStep[]
}

export interface GamificationQuestResult {
  id: string
  scope: "daily" | "weekly" | "community_daily" | "community_weekly"
  titleId: string
  titleEn: string
  descriptionId: string
  descriptionEn: string
  progress: number
  target: number
  completed: boolean
  userParticipated?: boolean
  rewardPoints: number
  actionPath: string
  dynamicSwap?: boolean
}

export interface DailyActivityPoint {
  dayKey: string
  label: string
  active: boolean
  mode: "trade" | "no_trade" | "plan" | "none"
}

export interface WeeklyActivityPoint {
  weekKey: string
  label: string
  active: boolean
  tradeCount: number
}

export interface AdherenceBucketStats {
  trades: number
  winrate: number | null
  totalR: number
}

export interface GamificationQuestStats {
  totalCompleted: number
  questStreak: number
  longestQuestStreak: number
  streakFreezesAvailable: number
  rolling20Brier: number | null
  avgProcessScore: number | null
  todayDailyQuestDone: boolean
}

export interface GamificationSummary {
  phiPoints: number
  monthlyPhiPoints: number
  rank: PhiRankDefinition
  nextRank: PhiRankDefinition | null
  progressPercent: number
  pointsToNextRank: number
  dailyStreak: {
    current: number
    longest: number
    activeToday: boolean
    history: DailyActivityPoint[]
  }
  weeklyStreak: {
    current: number
    longest: number
    activeThisWeek: boolean
    history: WeeklyActivityPoint[]
  }
  dailyQuests: GamificationQuestResult[]
  weeklyQuests: GamificationQuestResult[]
  communityQuests: GamificationQuestResult[]
  badges: GamificationBadgeResult[]
  questStats: GamificationQuestStats
  stats: {
    totalTrades: number
    completeTrades: number
    reviewedTrades: number
    avgDisciplineScore: number | null
    bestRMultiple: number | null
    publicDossiers: number
    resourcesStudied: number
    unreadResources: number
    unlockedBadges: number
    totalBadges: number
    totalBadgeTiersUnlocked: number
    maxTotalBadgeTiers: number
    totalPlans: number
    reviewedPlans: number
    validPlans: number
    invalidatedPlans: number
    noTradeDays: number
    planAccuracyPct: number | null
    planAdherencePct: number | null
    onPlanStats: AdherenceBucketStats
    offPlanStats: AdherenceBucketStats
  }
}

export type WeeklyChallengeDifficulty = "standard" | "hard" | "sovereign"

export type WeeklyChallengeRuleType =
  | "no_off_plan_week"
  | "disciplined_days_week"
  | "valid_plans_week"
  | "top_down_week"
  | "sniper_rr_week"
  | "no_trade_patience_week"
  | "mentor_submit_week"
  | "structured_plans_week"
  | "chart_quest_week"

export interface WeeklyChallengeTemplate {
  slug: string
  titleId: string
  titleEn: string
  descriptionId: string
  descriptionEn: string
  ruleType: WeeklyChallengeRuleType
  target: number
  difficulty: WeeklyChallengeDifficulty
  rewardPoints: number
}

export interface WeeklyChallengeEvaluation {
  progress: number
  target: number
  completed: boolean
  disqualified: boolean
  statusDetailId: string
  statusDetailEn: string
}

export const WEEKLY_CHALLENGE_TEMPLATES: readonly WeeklyChallengeTemplate[] = [
  {
    slug: "iron-desk-5d",
    titleId: "Iron Desk 5 Hari",
    titleEn: "5-Day Iron Desk",
    descriptionId: "Jaga konsistensi Daily Plan, Review No-Trade, atau Jurnal selama 5 hari dalam minggu ini.",
    descriptionEn: "Stay disciplined via Daily Plans, No-Trade check-ins, or Journals on 5 days this week.",
    ruleType: "disciplined_days_week",
    target: 5,
    difficulty: "standard",
    rewardPoints: 140
  },
  {
    slug: "desk-architect-4",
    titleId: "Arsitek Plan Lengkap",
    titleEn: "Complete Plan Architect",
    descriptionId: "Publikasikan 4 Trading Plan lengkap (Key Levels + Invalidation + Trigger terisi) minggu ini.",
    descriptionEn: "Publish 4 structured Trading Plans with Key Levels, Invalidation, and Execution Trigger this week.",
    ruleType: "structured_plans_week",
    target: 4,
    difficulty: "standard",
    rewardPoints: 130
  },
  {
    slug: "zen-capital-guard",
    titleId: "Zen Capital Guard",
    titleEn: "Zen Capital Guard",
    descriptionId: "Catat minimal 1 hari No Trade Disiplin saat market tidak memenuhi syarat plan awalmu.",
    descriptionEn: "Log at least 1 disciplined No-Trade After-Day Review when price fails to confirm your plan.",
    ruleType: "no_trade_patience_week",
    target: 1,
    difficulty: "standard",
    rewardPoints: 120
  },
  {
    slug: "zero-impulsive-week",
    titleId: "Zero Impulsive Week",
    titleEn: "Zero Impulsive Week",
    descriptionId: "Eksekusi minimal 3 jurnal On-Plan minggu ini dengan 0 trade Off-Plan. Satu pelanggaran langsung diskualifikasi!",
    descriptionEn: "Log at least 3 On-Plan trades this week with zero Off-Plan trades. A single Off-Plan trade disqualifies!",
    ruleType: "no_off_plan_week",
    target: 3,
    difficulty: "hard",
    rewardPoints: 240
  },
  {
    slug: "top-down-purist",
    titleId: "Top-Down Purist",
    titleEn: "Top-Down Purist",
    descriptionId: "Catat 2 jurnal trading lengkap dengan 3 tier chart (HTF + MTF + LTF) dalam minggu ini.",
    descriptionEn: "Log 2 complete journals attaching all 3 timeframe tiers (HTF + MTF + LTF) this week.",
    ruleType: "top_down_week",
    target: 2,
    difficulty: "hard",
    rewardPoints: 210
  },
  {
    slug: "mentor-audit-sprint",
    titleId: "Mentor Audit Sprint",
    titleEn: "Mentor Audit Sprint",
    descriptionId: "Ajukan 2 setup jurnal lengkap ke antrean Review Mentor minggu ini untuk audit eksekusi.",
    descriptionEn: "Submit 2 complete trade setups to the Mentor Review queue this week.",
    ruleType: "mentor_submit_week",
    target: 2,
    difficulty: "hard",
    rewardPoints: 200
  },
  {
    slug: "oracle-of-the-week",
    titleId: "Oracle of the Week",
    titleEn: "Oracle of the Week",
    descriptionId: "Raih 3 Trading Plan terverifikasi Valid pada After-Period Review dalam satu minggu.",
    descriptionEn: "Achieve 3 Trading Plans verified Valid during After-Period Reviews in a single week.",
    ruleType: "valid_plans_week",
    target: 3,
    difficulty: "sovereign",
    rewardPoints: 340
  },
  {
    slug: "sniper-hunt-3r",
    titleId: "Sniper Hunt 3R+",
    titleEn: "3R+ Sniper Hunt",
    descriptionId: "Tangkap minimal 1 eksekusi On-Plan dengan realisasi Risk-to-Reward >= 3.0R minggu ini.",
    descriptionEn: "Capture at least 1 On-Plan execution with a realized Risk-to-Reward >= 3.0R this week.",
    ruleType: "sniper_rr_week",
    target: 1,
    difficulty: "sovereign",
    rewardPoints: 360
  },
  {
    slug: "sovereign-zero-offplan",
    titleId: "Sovereign Discipline 5/5",
    titleEn: "Sovereign Discipline 5/5",
    descriptionId: "Catat 5 trade On-Plan minggu ini tanpa satu pun trade Off-Plan / impulsif.",
    descriptionEn: "Log 5 On-Plan trades this week with zero impulsive Off-Plan executions.",
    ruleType: "no_off_plan_week",
    target: 5,
    difficulty: "sovereign",
    rewardPoints: 400
  }
] as const

function hashWeekKey(weekKey: string): number {
  let h = 0
  for (let i = 0; i < weekKey.length; i++) {
    h = (h * 31 + weekKey.charCodeAt(i)) >>> 0
  }
  return h
}

export function getRotatingWeeklyChallengeTemplates(weekKey: string): WeeklyChallengeTemplate[] {
  const seed = hashWeekKey(weekKey)
  const standards = WEEKLY_CHALLENGE_TEMPLATES.filter((t) => t.difficulty === "standard")
  const hards = WEEKLY_CHALLENGE_TEMPLATES.filter((t) => t.difficulty === "hard")
  const sovereigns = WEEKLY_CHALLENGE_TEMPLATES.filter((t) => t.difficulty === "sovereign")

  const pick1 = standards[seed % standards.length]
  const pick2 = hards[Math.floor(seed / 3) % hards.length]
  const pick3 = sovereigns[Math.floor(seed / 7) % sovereigns.length]

  return [pick1, pick2, pick3].filter(Boolean)
}

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value)
}

export function getIsoWeekStartUtc(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  const day = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() - (day - 1))
  return d
}

export function toWeekKey(date: Date): string {
  return getIsoWeekStartUtc(date).toISOString().slice(0, 10)
}

export function toDayKey(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function toMonthKey(date: Date): string {
  return date.toISOString().slice(0, 7)
}

export function getCurrentPeriodKey(periodType: PlanPeriodType, now: Date = new Date()): string {
  if (periodType === "monthly") return toMonthKey(now)
  if (periodType === "weekly") return toWeekKey(now)
  return toDayKey(now)
}

export function shiftPeriodKey(
  periodType: PlanPeriodType,
  periodKey: string,
  delta: number
): string {
  if (periodType === "monthly") {
    const [y, m] = periodKey.split("-").map(Number)
    const d = new Date(Date.UTC(y || 2026, (m || 1) - 1 + delta, 1))
    return toMonthKey(d)
  }
  if (periodType === "weekly") {
    const d = new Date(`${periodKey}T00:00:00Z`)
    d.setUTCDate(d.getUTCDate() + delta * 7)
    return toWeekKey(d)
  }
  const d = new Date(`${periodKey}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + delta)
  return toDayKey(d)
}

export function formatPeriodKeyLabel(
  periodType: PlanPeriodType,
  periodKey: string,
  locale: "id" | "en" = "id"
): string {
  const loc = locale === "id" ? "id-ID" : "en-US"
  if (periodType === "monthly") {
    const [y, m] = periodKey.split("-").map(Number)
    const d = new Date(Date.UTC(y || 2026, (m || 1) - 1, 1))
    return d.toLocaleDateString(loc, { month: "long", year: "numeric", timeZone: "UTC" })
  }
  if (periodType === "weekly") {
    const start = new Date(`${periodKey}T00:00:00Z`)
    const end = new Date(start)
    end.setUTCDate(end.getUTCDate() + 6)
    const s = start.toLocaleDateString(loc, { day: "numeric", month: "short", timeZone: "UTC" })
    const e = end.toLocaleDateString(loc, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC"
    })
    return `${s} – ${e}`
  }
  const d = new Date(`${periodKey}T00:00:00Z`)
  return d.toLocaleDateString(loc, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  })
}

function normalizePhaseTier(phase: string): "htf" | "mtf" | "ltf" {
  if (phase === "htf" || phase === "pre_entry") return "htf"
  if (phase === "ltf" || phase === "post_trade") return "ltf"
  return "mtf"
}

function isCompleteThesis(meta: TradeMetadata | null): boolean {
  if (!meta) return false
  return Boolean(meta.bias?.trim() && meta.narrative?.trim() && meta.confluence?.trim())
}

function hasPsychologyReflection(meta: TradeMetadata | null): boolean {
  if (!meta) return false
  return Boolean(meta.executionPsychology?.trim() && meta.postExecutionNotes?.trim())
}

export function evaluateWeeklyChallenge(
  ruleType: WeeklyChallengeRuleType,
  target: number,
  weekKey: string,
  trades: GamificationTradeInput[],
  plans: GamificationPlanInput[],
  chartQuestAttempts: GamificationChartQuestInput[] = []
): WeeklyChallengeEvaluation {
  const weekTrades = trades.filter((tr) => toWeekKey(toDate(tr.openedAt)) === weekKey)
  const weekPlans = plans.filter((pl) => {
    if (pl.periodType === "weekly") return pl.periodKey === weekKey
    if (pl.periodType === "daily") return toWeekKey(new Date(`${pl.periodKey}T00:00:00Z`)) === weekKey
    return toWeekKey(toDate(pl.createdAt)) === weekKey
  })

  if (ruleType === "no_off_plan_week") {
    const offPlanCount = weekTrades.filter(
      (tr) => tr.metadata?.planAdherence === "off_plan"
    ).length
    const onPlanCount = weekTrades.filter(
      (tr) =>
        tr.metadata?.planAdherence === "aligned" ||
        tr.metadata?.planAdherence === "revised_plan"
    ).length
    const disqualified = offPlanCount > 0
    return {
      progress: Math.min(onPlanCount, target),
      target,
      completed: !disqualified && onPlanCount >= target,
      disqualified,
      statusDetailId: disqualified
        ? `Diskualifikasi: ditemukan ${offPlanCount} trade Off-Plan minggu ini.`
        : `${onPlanCount}/${target} trade On-Plan (0 pelanggaran Off-Plan).`,
      statusDetailEn: disqualified
        ? `Disqualified: ${offPlanCount} Off-Plan trade(s) logged this week.`
        : `${onPlanCount}/${target} On-Plan trades (0 Off-Plan violations).`
    }
  }

  if (ruleType === "disciplined_days_week") {
    const days = new Set<string>()
    for (const tr of weekTrades) {
      days.add(toDayKey(toDate(tr.openedAt)))
    }
    for (const pl of weekPlans) {
      if (pl.periodType === "daily") {
        days.add(pl.periodKey)
      } else if (pl.reviewOutcome === "no_trade" && pl.reviewedAt) {
        days.add(toDayKey(toDate(pl.reviewedAt)))
      }
    }
    return {
      progress: Math.min(days.size, target),
      target,
      completed: days.size >= target,
      disqualified: false,
      statusDetailId: `${days.size}/${target} hari aktif disiplin minggu ini.`,
      statusDetailEn: `${days.size}/${target} disciplined active days this week.`
    }
  }

  if (ruleType === "valid_plans_week") {
    const validCount = weekPlans.filter((pl) => pl.reviewOutcome === "valid").length
    return {
      progress: Math.min(validCount, target),
      target,
      completed: validCount >= target,
      disqualified: false,
      statusDetailId: `${validCount}/${target} Trading Plan terverifikasi Valid.`,
      statusDetailEn: `${validCount}/${target} Trading Plans verified Valid.`
    }
  }

  if (ruleType === "top_down_week") {
    const tdCount = weekTrades.filter((tr) => {
      const tiers = new Set(tr.chartPhases.map(normalizePhaseTier))
      return tiers.has("htf") && tiers.has("mtf") && tiers.has("ltf")
    }).length
    return {
      progress: Math.min(tdCount, target),
      target,
      completed: tdCount >= target,
      disqualified: false,
      statusDetailId: `${tdCount}/${target} jurnal lengkap HTF + MTF + LTF.`,
      statusDetailEn: `${tdCount}/${target} full HTF + MTF + LTF journals.`
    }
  }

  if (ruleType === "sniper_rr_week") {
    const sniperCount = weekTrades.filter(
      (tr) =>
        tr.rMultiple !== null &&
        tr.rMultiple >= 3 &&
        tr.metadata?.planAdherence !== "off_plan"
    ).length
    return {
      progress: Math.min(sniperCount, target),
      target,
      completed: sniperCount >= target,
      disqualified: false,
      statusDetailId: `${sniperCount}/${target} eksekusi >= 3.0R (bukan Off-Plan).`,
      statusDetailEn: `${sniperCount}/${target} >= 3.0R executions (not Off-Plan).`
    }
  }

  if (ruleType === "no_trade_patience_week") {
    const ntCount = weekPlans.filter((pl) => pl.reviewOutcome === "no_trade").length
    return {
      progress: Math.min(ntCount, target),
      target,
      completed: ntCount >= target,
      disqualified: false,
      statusDetailId: `${ntCount}/${target} evaluasi No Trade Disiplin minggu ini.`,
      statusDetailEn: `${ntCount}/${target} disciplined No-Trade reviews this week.`
    }
  }

  if (ruleType === "mentor_submit_week") {
    const subCount = weekTrades.filter(
      (tr) => tr.reviewStatus === "submitted" || tr.reviewStatus === "reviewed"
    ).length
    return {
      progress: Math.min(subCount, target),
      target,
      completed: subCount >= target,
      disqualified: false,
      statusDetailId: `${subCount}/${target} jurnal diajukan ke Review Mentor.`,
      statusDetailEn: `${subCount}/${target} journals submitted for Mentor Review.`
    }
  }

  if (ruleType === "chart_quest_week") {
    const qualifiedCount = chartQuestAttempts.filter(
      (a) =>
        toWeekKey(toDate(a.effectiveAt)) === weekKey &&
        a.processScore + a.calibrationScore >= 53
    ).length
    return {
      progress: Math.min(qualifiedCount, target),
      target,
      completed: qualifiedCount >= target,
      disqualified: false,
      statusDetailId: `${qualifiedCount}/${target} Blind Chart Quest dengan skor Process + Calibration >= 53 minggu ini.`,
      statusDetailEn: `${qualifiedCount}/${target} Blind Chart Quests with Process + Calibration >= 53 this week.`
    }
  }

  const structuredCount = weekPlans.filter(
    (pl) =>
      Boolean(pl.keyLevels?.trim()) &&
      Boolean(pl.invalidation?.trim()) &&
      Boolean(pl.executionTrigger?.trim())
  ).length
  return {
    progress: Math.min(structuredCount, target),
    target,
    completed: structuredCount >= target,
    disqualified: false,
    statusDetailId: `${structuredCount}/${target} plan terstruktur lengkap (Levels + Invalidation + Trigger).`,
    statusDetailEn: `${structuredCount}/${target} fully structured plans (Levels + Invalidation + Trigger).`
  }
}

export function resolvePhiRank(points: number): {
  rank: PhiRankDefinition
  nextRank: PhiRankDefinition | null
  progressPercent: number
  pointsToNextRank: number
} {
  let rank = PHI_RANKS[0]
  for (const candidate of PHI_RANKS) {
    if (points >= candidate.minPoints) {
      rank = candidate
    }
  }
  const idx = PHI_RANKS.findIndex((r) => r.level === rank.level)
  const nextRank = idx >= 0 && idx < PHI_RANKS.length - 1 ? PHI_RANKS[idx + 1] : null
  if (!nextRank) {
    return { rank, nextRank: null, progressPercent: 100, pointsToNextRank: 0 }
  }
  const span = Math.max(1, nextRank.minPoints - rank.minPoints)
  const earnedInTier = Math.max(0, points - rank.minPoints)
  const progressPercent = Math.min(100, Math.round((earnedInTier / span) * 100))
  return {
    rank,
    nextRank,
    progressPercent,
    pointsToNextRank: Math.max(0, nextRank.minPoints - points)
  }
}

function buildTieredBadge(config: {
  id: string
  category: BadgeCategory
  titleId: string
  titleEn: string
  descriptionId: string
  descriptionEn: string
  icon: BadgeIconKey
  metricValue: number
  tierTargets: [number, number, number, number, number]
  tierRewards: [number, number, number, number, number]
}): GamificationBadgeResult {
  const tiers: BadgeTierStep[] = BADGE_TIER_META.map((meta, idx) => {
    const target = config.tierTargets[idx]
    const rewardPoints = config.tierRewards[idx]
    return {
      level: meta.level,
      roman: meta.roman,
      name: meta.name,
      target,
      rewardPoints,
      completed: config.metricValue >= target
    }
  })

  const completedTiers = tiers.filter((t) => t.completed)
  const currentTier = completedTiers.length
  const maxTier = tiers.length
  const isMaxed = currentTier >= maxTier
  const activeTierMeta = currentTier > 0 ? tiers[currentTier - 1] : null
  const nextTier = !isMaxed ? tiers[currentTier] : tiers[maxTier - 1]
  const earnedPoints = completedTiers.reduce((acc, t) => acc + t.rewardPoints, 0)

  return {
    id: config.id,
    category: config.category,
    titleId: config.titleId,
    titleEn: config.titleEn,
    descriptionId: config.descriptionId,
    descriptionEn: config.descriptionEn,
    icon: config.icon,
    unlocked: currentTier >= 1,
    isMaxed,
    currentTier,
    maxTier,
    currentTierRoman: activeTierMeta?.roman ?? null,
    currentTierName: activeTierMeta?.name ?? null,
    metricValue: config.metricValue,
    progress: Math.min(config.metricValue, nextTier.target),
    target: nextTier.target,
    rewardPoints: nextTier.rewardPoints,
    nextRewardPoints: isMaxed ? 0 : nextTier.rewardPoints,
    earnedPoints,
    tiers
  }
}

function isWeekendUtc(date: Date): boolean {
  const dow = date.getUTCDay()
  return dow === 0 || dow === 6
}

function hasMissedWeekdayBetween(earlierDayKey: string, laterDayKey: string): boolean {
  const cursor = new Date(`${earlierDayKey}T00:00:00Z`)
  const end = new Date(`${laterDayKey}T00:00:00Z`)
  cursor.setUTCDate(cursor.getUTCDate() + 1)
  while (cursor.getTime() < end.getTime()) {
    if (!isWeekendUtc(cursor)) return true
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return false
}

export function computeUserGamification(input: GamificationUserInput): GamificationSummary {
  const now = input.now ?? new Date()
  const todayKey = toDayKey(now)
  const currentMonthPrefix = toMonthKey(now)
  const currentWeekStart = getIsoWeekStartUtc(now)
  const currentWeekKey = toWeekKey(now)
  const prevWeekDate = new Date(currentWeekStart)
  prevWeekDate.setUTCDate(prevWeekDate.getUTCDate() - 7)
  const prevWeekKey = toWeekKey(prevWeekDate)

  const sortedTrades = [...input.trades].sort(
    (a, b) => toDate(a.openedAt).getTime() - toDate(b.openedAt).getTime()
  )
  const plans = input.plans ?? []

  const dayTradeCap = new Map<string, number>()
  const weekTradeCounts = new Map<string, number>()
  const activeWeeks = new Set<string>()
  const activeDaysMode = new Map<string, "trade" | "no_trade" | "plan">()
  const activeDaysInCurrentWeek = new Set<string>()

  const markActiveDay = (dayKey: string, mode: "trade" | "no_trade" | "plan") => {
    const existing = activeDaysMode.get(dayKey)
    if (!existing || mode === "trade" || (mode === "no_trade" && existing === "plan")) {
      activeDaysMode.set(dayKey, mode)
    }
    const d = new Date(`${dayKey}T00:00:00Z`)
    const wk = toWeekKey(d)
    activeWeeks.add(wk)
    if (wk === currentWeekKey) {
      activeDaysInCurrentWeek.add(dayKey)
    }
  }

  let totalPoints = 0
  let monthlyPoints = 0
  let completeTrades = 0
  let fullTopDownTrades = 0
  let publicDossiers = 0
  let tradesWithCharts = 0
  let lossWithReflection = 0
  let controlledRiskTrades = 0
  let bestRMultiple: number | null = null
  let sniper3RCount = 0
  let sniper5RCount = 0
  let sniper10RCount = 0

  let onPlanTrades = 0
  let onPlanWins = 0
  let onPlanTotalR = 0
  let offPlanTrades = 0
  let offPlanWins = 0
  let offPlanTotalR = 0
  let tradesWithPlanStatus = 0
  let todayOnPlanTrades = 0

  let weekTopDownJournals = 0
  let weekSubmittedOrReviewed = 0

  for (const trade of sortedTrades) {
    const opened = toDate(trade.openedAt)
    const dayKey = toDayKey(opened)
    const weekKey = toWeekKey(opened)
    const inCurrentMonth = dayKey.startsWith(currentMonthPrefix)
    const inCurrentWeek = weekKey === currentWeekKey

    markActiveDay(dayKey, "trade")
    weekTradeCounts.set(weekKey, (weekTradeCounts.get(weekKey) ?? 0) + 1)

    const tiers = new Set(trade.chartPhases.map(normalizePhaseTier))
    const hasCharts = trade.chartPhases.length > 0
    const hasAllThreeTiers = tiers.has("htf") && tiers.has("mtf") && tiers.has("ltf")
    const completeThesis = isCompleteThesis(trade.metadata)
    const psychReflection = hasPsychologyReflection(trade.metadata)
    const isPublic = Boolean(trade.metadata?.share?.enabled && trade.metadata?.share?.slug)
    const adherence = trade.metadata?.planAdherence

    if (hasCharts) tradesWithCharts += 1
    if (completeThesis) completeTrades += 1
    if (hasAllThreeTiers) fullTopDownTrades += 1
    if (isPublic) publicDossiers += 1

    if (trade.rMultiple !== null && Number.isFinite(trade.rMultiple)) {
      if (bestRMultiple === null || trade.rMultiple > bestRMultiple) {
        bestRMultiple = Number(trade.rMultiple.toFixed(2))
      }
      if (trade.rMultiple >= 3) sniper3RCount += 1
      if (trade.rMultiple >= 5) sniper5RCount += 1
      if (trade.rMultiple >= 10) sniper10RCount += 1
      if (trade.rMultiple < 0 && psychReflection) {
        lossWithReflection += 1
      }
      if (trade.rMultiple >= -1.25) {
        controlledRiskTrades += 1
      }
    }

    if (adherence === "aligned" || adherence === "revised_plan") {
      tradesWithPlanStatus += 1
      onPlanTrades += 1
      if (dayKey === todayKey) todayOnPlanTrades += 1
      if (trade.rMultiple !== null && Number.isFinite(trade.rMultiple)) {
        if (trade.rMultiple > 0) onPlanWins += 1
        onPlanTotalR += trade.rMultiple
      }
    } else if (adherence === "off_plan" || adherence === "no_plan") {
      tradesWithPlanStatus += 1
      offPlanTrades += 1
      if (trade.rMultiple !== null && Number.isFinite(trade.rMultiple)) {
        if (trade.rMultiple > 0) offPlanWins += 1
        offPlanTotalR += trade.rMultiple
      }
    }

    if (inCurrentWeek) {
      if (hasAllThreeTiers) weekTopDownJournals += 1
      if (trade.reviewStatus === "submitted" || trade.reviewStatus === "reviewed") {
        weekSubmittedOrReviewed += 1
      }
    }

    const usedToday = dayTradeCap.get(dayKey) ?? 0
    if (usedToday < 3) {
      dayTradeCap.set(dayKey, usedToday + 1)
      let pts = 15
      if (completeThesis) pts += 15
      if (hasAllThreeTiers) pts += 20
      else if (hasCharts) pts += 10
      if (psychReflection) pts += 10
      if (trade.reviewStatus === "submitted" || trade.reviewStatus === "reviewed") {
        pts += 15
      }
      if (adherence === "aligned") pts += 15
      else if (adherence === "revised_plan") pts += 10
      totalPoints += pts
      if (inCurrentMonth) monthlyPoints += pts
    }
  }

  let planArchitectureUnits = 0
  let validPlans = 0
  let invalidatedPlans = 0
  let noTradeDays = 0
  let reviewedPlans = 0
  let adaptiveValidPlans = 0

  let todayPlansCreated = 0
  let todayPlansReviewed = 0
  let todayNoTradeReviews = 0
  let weekWeeklyPlansCreated = 0

  const dailyPlanCap = new Map<string, number>()
  const weeklyPlanCap = new Map<string, number>()
  const monthlyPlanCap = new Map<string, number>()

  for (const plan of plans) {
    const created = toDate(plan.createdAt)
    const createdDay = toDayKey(created)
    const inCurrentMonth = createdDay.startsWith(currentMonthPrefix)

    if (plan.periodType === "monthly") {
      planArchitectureUnits += 4
      const used = monthlyPlanCap.get(plan.periodKey) ?? 0
      if (used < 4) {
        monthlyPlanCap.set(plan.periodKey, used + 1)
        totalPoints += 35
        if (inCurrentMonth) monthlyPoints += 35
      }
    } else if (plan.periodType === "weekly") {
      planArchitectureUnits += 2
      if (plan.periodKey === currentWeekKey) weekWeeklyPlansCreated += 1
      const used = weeklyPlanCap.get(plan.periodKey) ?? 0
      if (used < 4) {
        weeklyPlanCap.set(plan.periodKey, used + 1)
        totalPoints += 25
        if (inCurrentMonth) monthlyPoints += 25
      }
    } else {
      planArchitectureUnits += 1
      markActiveDay(plan.periodKey, "plan")
      if (plan.periodKey === todayKey) todayPlansCreated += 1
      const used = dailyPlanCap.get(plan.periodKey) ?? 0
      if (used < 3) {
        dailyPlanCap.set(plan.periodKey, used + 1)
        totalPoints += 20
        if (inCurrentMonth) monthlyPoints += 20
      }
    }

    if (plan.reviewOutcome !== "pending") {
      reviewedPlans += 1
      const revDate = plan.reviewedAt ? toDate(plan.reviewedAt) : created
      const revDay = toDayKey(revDate)
      const revInMonth = revDay.startsWith(currentMonthPrefix)

      if (plan.reviewOutcome === "valid") {
        validPlans += 1
        if (plan.version > 1) adaptiveValidPlans += 1
        totalPoints += 30
        if (revInMonth) monthlyPoints += 30
      } else if (plan.reviewOutcome === "no_trade") {
        noTradeDays += 1
        markActiveDay(plan.periodType === "daily" ? plan.periodKey : revDay, "no_trade")
        totalPoints += 25
        if (revInMonth) monthlyPoints += 25
      } else if (plan.reviewOutcome === "invalidated") {
        invalidatedPlans += 1
        totalPoints += 15
        if (revInMonth) monthlyPoints += 15
      }

      if (revDay === todayKey || (plan.periodType === "daily" && plan.periodKey === todayKey)) {
        todayPlansReviewed += 1
        if (plan.reviewOutcome === "no_trade") todayNoTradeReviews += 1
      }
    }
  }

  let perfectReviews = 0
  let totalScore = 0
  const reviewedJournalIds = new Set<string>()
  for (const rev of input.reviews) {
    const revDate = toDate(rev.createdAt)
    const weekKey = toWeekKey(revDate)
    const inCurrentMonth = toDayKey(revDate).startsWith(currentMonthPrefix)
    activeWeeks.add(weekKey)
    reviewedJournalIds.add(rev.journalId)
    totalScore += rev.disciplineScore
    if (rev.disciplineScore >= 5) perfectReviews += 1

    const revPts =
      rev.disciplineScore >= 5 ? 65 : rev.disciplineScore >= 4 ? 40 : rev.disciplineScore >= 3 ? 20 : 10
    totalPoints += revPts
    if (inCurrentMonth) monthlyPoints += revPts
  }

  const publicSharePts = Math.min(publicDossiers, 15) * 15
  totalPoints += publicSharePts

  const uniqueResources = Array.from(new Set(input.readResourceIds))
  const resourcePts = uniqueResources.length * 20
  totalPoints += resourcePts

  if (input.hasDiscord) totalPoints += 30
  if (input.hasTelegram) totalPoints += 30

  for (const ch of input.completedChallengeRewards ?? []) {
    totalPoints += ch.rewardPoints
    if (ch.completedInCurrentMonth) {
      monthlyPoints += ch.rewardPoints
    }
  }

  const chartQuestAttempts = input.chartQuestAttempts ?? []
  const questPhiByDay = new Map<string, number[]>()
  const completedDailyQuestWeekdays = new Set<string>()
  let todayDailyQuestDone = false
  let fullMtfQuestCount = 0
  let goodNoTradeQuestCount = 0
  let totalQuestProcessScore = 0

  for (const attempt of chartQuestAttempts) {
    const effectiveDate = toDate(attempt.effectiveAt)
    const effectiveDayKey = toDayKey(effectiveDate)
    const attemptPhi = computeQuestSingleAttemptPhi(attempt)
    const dayScores = questPhiByDay.get(effectiveDayKey)
    if (dayScores) {
      dayScores.push(attemptPhi)
    } else {
      questPhiByDay.set(effectiveDayKey, [attemptPhi])
    }

    totalQuestProcessScore += attempt.processScore
    if (attempt.timeframesCount >= 3) fullMtfQuestCount += 1
    if (attempt.outcome === "no_trade_good") goodNoTradeQuestCount += 1

    if (attempt.scenarioKind === "daily" && attempt.activeDateKey === todayKey) {
      todayDailyQuestDone = true
    }

    if (
      attempt.scenarioKind === "daily" &&
      attempt.activeDateKey &&
      attempt.activeDateKey === effectiveDayKey &&
      attempt.activeDateKey <= todayKey
    ) {
      const activeDate = new Date(`${attempt.activeDateKey}T00:00:00Z`)
      if (!Number.isNaN(activeDate.getTime()) && !isWeekendUtc(activeDate)) {
        completedDailyQuestWeekdays.add(attempt.activeDateKey)
      }
    }
  }

  for (const [dayKey, dayScores] of questPhiByDay.entries()) {
    dayScores.sort((a, b) => b - a)
    const cappedDayPhi = dayScores.slice(0, 2).reduce((acc, v) => acc + v, 0)
    totalPoints += cappedDayPhi
    if (dayKey.startsWith(currentMonthPrefix)) {
      monthlyPoints += cappedDayPhi
    }
  }

  let questStreak = 0
  let longestQuestStreak = 0
  let streakFreezesAvailable = 0

  if (completedDailyQuestWeekdays.size > 0) {
    const sortedQuestDays = Array.from(completedDailyQuestWeekdays).sort()
    const questCursor = new Date(`${sortedQuestDays[0]}T00:00:00Z`)
    const questEnd = new Date(`${todayKey}T00:00:00Z`)
    let consecutiveForFreeze = 0

    while (questCursor.getTime() <= questEnd.getTime()) {
      if (!isWeekendUtc(questCursor)) {
        const dk = toDayKey(questCursor)
        if (completedDailyQuestWeekdays.has(dk)) {
          questStreak += 1
          if (questStreak > longestQuestStreak) {
            longestQuestStreak = questStreak
          }
          consecutiveForFreeze += 1
          if (consecutiveForFreeze >= 5) {
            streakFreezesAvailable = Math.min(2, streakFreezesAvailable + 1)
            consecutiveForFreeze = 0
          }
        } else if (dk < todayKey) {
          if (streakFreezesAvailable > 0) {
            streakFreezesAvailable -= 1
            consecutiveForFreeze = 0
          } else {
            questStreak = 0
            consecutiveForFreeze = 0
          }
        }
      }
      questCursor.setUTCDate(questCursor.getUTCDate() + 1)
    }
  }

  const brierEligibleAttempts = chartQuestAttempts
    .filter((a): a is GamificationChartQuestInput & { brierScore: number } => a.brierScore !== null)
    .sort((a, b) => toDate(a.effectiveAt).getTime() - toDate(b.effectiveAt).getTime())

  let calibratedCheckpoints = 0
  let rolling20Brier: number | null = null

  if (brierEligibleAttempts.length >= 20) {
    for (let i = 19; i < brierEligibleAttempts.length; i++) {
      let sum = 0
      for (let j = i - 19; j <= i; j++) {
        sum += brierEligibleAttempts[j].brierScore
      }
      const mean = sum / 20
      if (Number(mean.toFixed(6)) <= 0.2) {
        calibratedCheckpoints += 1
      }
      if (i === brierEligibleAttempts.length - 1) {
        rolling20Brier = Number(mean.toFixed(4))
      }
    }
  } else if (brierEligibleAttempts.length > 0) {
    let sum = 0
    for (const a of brierEligibleAttempts) {
      sum += a.brierScore
    }
    rolling20Brier = Number((sum / brierEligibleAttempts.length).toFixed(4))
  }

  const avgQuestProcessScore =
    chartQuestAttempts.length > 0
      ? Number((totalQuestProcessScore / chartQuestAttempts.length).toFixed(2))
      : null

  const sortedDayKeys = Array.from(activeDaysMode.keys()).sort()
  let longestDailyStreak = 0
  let runningDay = 0
  let prevDayKey: string | null = null
  for (const dk of sortedDayKeys) {
    if (prevDayKey !== null && !hasMissedWeekdayBetween(prevDayKey, dk)) {
      runningDay += 1
    } else {
      runningDay = 1
    }
    if (runningDay > longestDailyStreak) longestDailyStreak = runningDay
    prevDayKey = dk
  }

  const activeToday = activeDaysMode.has(todayKey)
  let currentDailyStreak = 0
  const cursor = new Date(`${todayKey}T00:00:00Z`)
  if (activeToday) {
    currentDailyStreak = 1
  }
  cursor.setUTCDate(cursor.getUTCDate() - 1)
  let steps = 0
  while (steps < 400) {
    steps += 1
    const dk = toDayKey(cursor)
    if (activeDaysMode.has(dk)) {
      currentDailyStreak += 1
      cursor.setUTCDate(cursor.getUTCDate() - 1)
      continue
    }
    if (isWeekendUtc(cursor)) {
      cursor.setUTCDate(cursor.getUTCDate() - 1)
      continue
    }
    break
  }

  const dailyHistory: DailyActivityPoint[] = []
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i))
    const dk = toDayKey(d)
    const mode = activeDaysMode.get(dk) ?? "none"
    dailyHistory.push({
      dayKey: dk,
      label: d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
      active: mode !== "none",
      mode
    })
  }

  const sortedWeekKeys = Array.from(activeWeeks).sort()
  let longestWeeklyStreak = 0
  let runningWeek = 0
  let prevWeekStamp: number | null = null
  for (const wk of sortedWeekKeys) {
    const stamp = new Date(`${wk}T00:00:00Z`).getTime()
    if (prevWeekStamp !== null && Math.round((stamp - prevWeekStamp) / (7 * 86400_000)) === 1) {
      runningWeek += 1
    } else {
      runningWeek = 1
    }
    if (runningWeek > longestWeeklyStreak) longestWeeklyStreak = runningWeek
    prevWeekStamp = stamp
  }

  const activeThisWeek = activeWeeks.has(currentWeekKey)
  let currentWeeklyStreak = 0
  if (activeThisWeek || activeWeeks.has(prevWeekKey)) {
    const cursor = new Date(activeThisWeek ? currentWeekStart : prevWeekDate)
    while (activeWeeks.has(toWeekKey(cursor))) {
      currentWeeklyStreak += 1
      cursor.setUTCDate(cursor.getUTCDate() - 7)
    }
  }

  const weeklyHistory: WeeklyActivityPoint[] = []
  for (let i = 7; i >= 0; i--) {
    const d = new Date(currentWeekStart)
    d.setUTCDate(d.getUTCDate() - i * 7)
    const wk = toWeekKey(d)
    weeklyHistory.push({
      weekKey: wk,
      label: d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
      active: activeWeeks.has(wk),
      tradeCount: weekTradeCounts.get(wk) ?? 0
    })
  }

  const dailyStreakBonus = currentDailyStreak * 15
  const weeklyStreakBonus = currentWeeklyStreak * 30
  totalPoints += dailyStreakBonus + weeklyStreakBonus
  if (activeToday) monthlyPoints += Math.min(dailyStreakBonus, 150)
  if (activeThisWeek) monthlyPoints += Math.min(weeklyStreakBonus, 120)

  const dailyQuests: GamificationQuestResult[] = [
    {
      id: "daily_plan",
      scope: "daily",
      titleId: "Buat Daily Plan Hari Ini",
      titleEn: "Publish Today's Daily Plan",
      descriptionId: "Tetapkan bias, key levels, invalidation, & trigger sebelum mencari entry.",
      descriptionEn: "Define bias, key levels, invalidation, and trigger before hunting entries.",
      progress: Math.min(todayPlansCreated, 1),
      target: 1,
      completed: todayPlansCreated >= 1,
      rewardPoints: 25,
      actionPath: "/app/plans"
    },
    {
      id: "daily_review",
      scope: "daily",
      titleId: "Selesaikan After-Day Review",
      titleEn: "Complete After-Day Review",
      descriptionId: "Evaluasi plan hari ini (Valid, Invalidated, atau No Trade Disiplin).",
      descriptionEn: "Review today's plan outcome (Valid, Invalidated, or Disciplined No Trade).",
      progress: Math.min(todayPlansReviewed, 1),
      target: 1,
      completed: todayPlansReviewed >= 1,
      rewardPoints: 25,
      actionPath: "/app/plans"
    },
    {
      id: "daily_discipline_action",
      scope: "daily",
      titleId: "Eksekusi Sesuai Plan atau No-Trade Disiplin",
      titleEn: "On-Plan Trade or Disciplined No-Trade",
      descriptionId: "Catat 1 jurnal Sesuai Plan atau jaga modal dengan status No Trade hari ini.",
      descriptionEn: "Log 1 On-Plan trade or protect capital with a No-Trade check-in today.",
      progress: Math.min(todayOnPlanTrades + todayNoTradeReviews, 1),
      target: 1,
      completed: todayOnPlanTrades + todayNoTradeReviews >= 1,
      rewardPoints: 25,
      actionPath: "/app/journal/new"
    },
    {
      id: "daily_chart_quest",
      scope: "daily",
      titleId: "Selesaikan Blind MTF Quest Hari Ini",
      titleEn: "Complete Today's Blind MTF Quest",
      descriptionId: "Analisis chart blind HTF/MTF/LTF, tetapkan ticket & confidence, lalu buka reveal.",
      descriptionEn: "Analyze today's blind HTF/MTF/LTF setup, commit your ticket & confidence, and reveal.",
      progress: todayDailyQuestDone ? 1 : 0,
      target: 1,
      completed: todayDailyQuestDone,
      rewardPoints: 25,
      actionPath: "/app/quest"
    }
  ]

  const totalAvailable = input.totalAvailableResources ?? 0
  const unreadResources = Math.max(0, totalAvailable - uniqueResources.length)
  const readDates = input.resourceReadDates ?? {}
  const studiedThisWeekCount = Object.values(readDates).filter((iso) => {
    const parsed = new Date(iso)
    return !Number.isNaN(parsed.getTime()) && toWeekKey(parsed) === currentWeekKey
  }).length

  const fourthWeeklyQuest: GamificationQuestResult =
    unreadResources > 0
      ? {
          id: "weekly_study_library",
          scope: "weekly",
          titleId: "Pelajari 1 Materi Baru di Library",
          titleEn: "Study 1 Unread Library Playbook",
          descriptionId: `Tersisa ${unreadResources} materi belum dibaca untuk meningkatkan edge analisismu.`,
          descriptionEn: `${unreadResources} unread playbooks remaining to sharpen your analytical edge.`,
          progress: Math.min(studiedThisWeekCount, 1),
          target: 1,
          completed: studiedThisWeekCount >= 1,
          rewardPoints: 40,
          actionPath: "/app/library",
          dynamicSwap: false
        }
      : {
          id: "weekly_top_down_journal",
          scope: "weekly",
          titleId: "Catat 1 Jurnal Top-Down (HTF + MTF + LTF)",
          titleEn: "Log 1 Full Top-Down Journal (HTF+MTF+LTF)",
          descriptionId:
            "Semua materi Library sudah diselesaikan — misi otomatis berganti ke praktik chart 3-tier!",
          descriptionEn:
            "All Library resources completed — quest dynamically swapped to 3-tier chart mastery!",
          progress: Math.min(weekTopDownJournals, 1),
          target: 1,
          completed: weekTopDownJournals >= 1,
          rewardPoints: 50,
          actionPath: "/app/journal/new",
          dynamicSwap: true
        }

  const weeklyQuests: GamificationQuestResult[] = [
    {
      id: "weekly_plan",
      scope: "weekly",
      titleId: "Susun Weekly Plan Minggu Ini",
      titleEn: "Publish This Week's Weekly Plan",
      descriptionId: "Petakan bias mingguan dan area likuiditas utama sebagai kompas harian.",
      descriptionEn: "Map weekly bias and primary liquidity pools as your daily compass.",
      progress: Math.min(weekWeeklyPlansCreated, 1),
      target: 1,
      completed: weekWeeklyPlansCreated >= 1,
      rewardPoints: 40,
      actionPath: "/app/plans"
    },
    {
      id: "weekly_disciplined_days",
      scope: "weekly",
      titleId: "Raih 4 Hari Disiplin Minggu Ini",
      titleEn: "Hit 4 Disciplined Days This Week",
      descriptionId: "Aktif membuat Daily Plan, Review No-Trade, atau Jurnal minimal 4 hari.",
      descriptionEn: "Stay active via Daily Plans, No-Trade check-ins, or Journals on 4 days.",
      progress: Math.min(activeDaysInCurrentWeek.size, 4),
      target: 4,
      completed: activeDaysInCurrentWeek.size >= 4,
      rewardPoints: 60,
      actionPath: "/app/plans"
    },
    {
      id: "weekly_mentor_submit",
      scope: "weekly",
      titleId: "Ajukan 1 Setup ke Review Mentor",
      titleEn: "Submit 1 Setup for Mentor Review",
      descriptionId: "Kirim jurnal terbaikmu minggu ini untuk audit skor disiplin mentor.",
      descriptionEn: "Send your best setup this week for a mentor discipline score audit.",
      progress: Math.min(weekSubmittedOrReviewed, 1),
      target: 1,
      completed: weekSubmittedOrReviewed >= 1,
      rewardPoints: 45,
      actionPath: "/app/journal"
    },
    fourthWeeklyQuest
  ]

  const comm = input.communityActivity ?? {
    todayPlanAndReviewCount: todayPlansCreated + todayPlansReviewed,
    todayUserParticipated: todayPlansCreated > 0 || todayPlansReviewed > 0,
    weekPlanAndJournalCount: activeDaysInCurrentWeek.size,
    weekUserParticipated: activeThisWeek,
    activeMemberCount: 3
  }
  const dailyCommunityTarget = Math.max(3, Math.ceil(comm.activeMemberCount * 0.75))
  const weeklyCommunityTarget = Math.max(10, comm.activeMemberCount * 3)

  const communityQuests: GamificationQuestResult[] = [
    {
      id: "community_daily_pulse",
      scope: "community_daily",
      titleId: "Misi Harian Komunitas: Desk Discipline Pulse",
      titleEn: "Daily Community Quest: Desk Discipline Pulse",
      descriptionId: `Bersama capai ${dailyCommunityTarget} Daily Plan & After-Day Review hari ini. Kontributor mendapat bonus ΦP!`,
      descriptionEn: `Collectively reach ${dailyCommunityTarget} Daily Plans & Reviews today. Contributors earn bonus ΦP!`,
      progress: Math.min(comm.todayPlanAndReviewCount, dailyCommunityTarget),
      target: dailyCommunityTarget,
      completed: comm.todayPlanAndReviewCount >= dailyCommunityTarget,
      userParticipated: comm.todayUserParticipated,
      rewardPoints: 40,
      actionPath: "/app/community-plans"
    },
    {
      id: "community_weekly_forge",
      scope: "community_weekly",
      titleId: "Misi Mingguan Komunitas: Collective Edge",
      titleEn: "Weekly Community Quest: Collective Edge",
      descriptionId: `Bersama kumpulkan ${weeklyCommunityTarget} Plan & Jurnal terstruktur minggu ini di seluruh desk ΦARK.`,
      descriptionEn: `Collectively log ${weeklyCommunityTarget} structured Plans & Journals across the ΦARK desk this week.`,
      progress: Math.min(comm.weekPlanAndJournalCount, weeklyCommunityTarget),
      target: weeklyCommunityTarget,
      completed: comm.weekPlanAndJournalCount >= weeklyCommunityTarget,
      userParticipated: comm.weekUserParticipated,
      rewardPoints: 100,
      actionPath: "/app/community-plans"
    }
  ]

  for (const q of [...dailyQuests, ...weeklyQuests]) {
    if (q.completed) {
      totalPoints += q.rewardPoints
      monthlyPoints += q.rewardPoints
    }
  }
  for (const cq of communityQuests) {
    if (cq.completed && cq.userParticipated) {
      totalPoints += cq.rewardPoints
      monthlyPoints += cq.rewardPoints
    }
  }

  const communityContributionUnits =
    plans.length + (input.hasDiscord ? 1 : 0) + (input.hasTelegram ? 1 : 0)

  const badges: GamificationBadgeResult[] = [
    buildTieredBadge({
      id: "first_ledger",
      category: "process",
      titleId: "Ledger Craftsman",
      titleEn: "Ledger Craftsman",
      descriptionId: "Catat jurnal trading lengkap dengan lampiran chart secara berulang.",
      descriptionEn: "Repeatedly log trade journal entries with chart attachments.",
      icon: "book",
      metricValue: tradesWithCharts,
      tierTargets: [1, 10, 30, 75, 150],
      tierRewards: [30, 75, 150, 300, 600]
    }),
    buildTieredBadge({
      id: "top_down_architect",
      category: "process",
      titleId: "Top-Down Architect",
      titleEn: "Top-Down Architect",
      descriptionId: "Lampirkan analisis lengkap 3 tier (HTF + MTF + LTF) pada jurnalmu.",
      descriptionEn: "Attach complete 3-tier chart stacks (HTF + MTF + LTF) to your trades.",
      icon: "stack",
      metricValue: fullTopDownTrades,
      tierTargets: [1, 5, 15, 35, 75],
      tierRewards: [50, 120, 240, 450, 800]
    }),
    buildTieredBadge({
      id: "iron_discipline",
      category: "process",
      titleId: "Iron Discipline",
      titleEn: "Iron Discipline",
      descriptionId: "Raih Skor Disiplin sempurna 5/5 dari mentor ΦARK secara konsisten.",
      descriptionEn: "Consistently earn perfect 5/5 Discipline Scores from ΦARK mentors.",
      icon: "crown",
      metricValue: perfectReviews,
      tierTargets: [1, 3, 8, 15, 30],
      tierRewards: [80, 160, 320, 600, 1000]
    }),
    buildTieredBadge({
      id: "mentor_regular",
      category: "process",
      titleId: "Feedback Seeker",
      titleEn: "Feedback Seeker",
      descriptionId: "Selesaikan evaluasi jurnal bersama mentor ΦARK secara berkelanjutan.",
      descriptionEn: "Complete mentor-reviewed trade evaluations continuously.",
      icon: "chat",
      metricValue: reviewedJournalIds.size,
      tierTargets: [2, 5, 12, 25, 50],
      tierRewards: [60, 130, 250, 480, 850]
    }),
    buildTieredBadge({
      id: "process_over_outcome",
      category: "process",
      titleId: "Process Over Outcome",
      titleEn: "Process Over Outcome",
      descriptionId: "Tulis refleksi Psikologi & Pasca-Eksekusi lengkap saat mengalami trade loss.",
      descriptionEn: "Write complete Psychology & Post-Execution reflections on losing trades.",
      icon: "brain",
      metricValue: lossWithReflection,
      tierTargets: [1, 4, 10, 20, 40],
      tierRewards: [50, 110, 220, 400, 750]
    }),
    buildTieredBadge({
      id: "risk_guardian",
      category: "process",
      titleId: "Risk Guardian",
      titleEn: "Risk Guardian",
      descriptionId: "Jaga disiplin risiko (RR >= -1.25R) tanpa over-loss secara konsisten.",
      descriptionEn: "Maintain strict risk control (RR >= -1.25R) across your execution ledger.",
      icon: "shield",
      metricValue: controlledRiskTrades,
      tierTargets: [5, 15, 35, 75, 150],
      tierRewards: [60, 140, 280, 520, 950]
    }),
    buildTieredBadge({
      id: "plan_architect",
      category: "plan",
      titleId: "Plan Architect",
      titleEn: "Plan Architect",
      descriptionId: "Susun blueprint Trading Plan top-down (Daily=1, Weekly=2, Monthly=4 poin).",
      descriptionEn: "Build top-down Trading Plans consistently (Daily=1, Weekly=2, Monthly=4 pts).",
      icon: "compass",
      metricValue: planArchitectureUnits,
      tierTargets: [3, 15, 40, 90, 180],
      tierRewards: [60, 140, 280, 550, 1000]
    }),
    buildTieredBadge({
      id: "plan_faithful",
      category: "plan",
      titleId: "Plan Faithful",
      titleEn: "Plan Faithful",
      descriptionId: "Eksekusi trade secara konsisten Sesuai Daily Plan atau Revisi Plan terukur.",
      descriptionEn: "Repeatedly execute trades aligned with your Daily Plan or structured revisions.",
      icon: "check",
      metricValue: onPlanTrades,
      tierTargets: [3, 10, 25, 55, 100],
      tierRewards: [70, 160, 320, 620, 1100]
    }),
    buildTieredBadge({
      id: "patient_hunter",
      category: "plan",
      titleId: "Patient Hunter",
      titleEn: "Patient Hunter",
      descriptionId: "Catat evaluasi hari No Trade Disiplin saat market tidak memberi konfirmasi.",
      descriptionEn: "Log disciplined No-Trade days when price fails to meet your setup criteria.",
      icon: "pause",
      metricValue: noTradeDays,
      tierTargets: [2, 6, 15, 30, 60],
      tierRewards: [65, 150, 300, 580, 1000]
    }),
    buildTieredBadge({
      id: "adaptive_mind",
      category: "plan",
      titleId: "Adaptive Mind",
      titleEn: "Adaptive Mind",
      descriptionId: "Revisi plan berbasis reaksi harga dengan alasan jelas lalu tervalidasi Valid.",
      descriptionEn: "Revise plans objectively from price reaction and verify them Valid on review.",
      icon: "refresh",
      metricValue: adaptiveValidPlans,
      tierTargets: [1, 3, 8, 16, 30],
      tierRewards: [65, 140, 280, 520, 950]
    }),
    buildTieredBadge({
      id: "chart_oracle",
      category: "plan",
      titleId: "Chart Oracle",
      titleEn: "Chart Oracle",
      descriptionId: "Kumpulkan Trading Plan terverifikasi Valid pada evaluasi akhir periode.",
      descriptionEn: "Accumulate Trading Plans verified Valid during After-Period Reviews.",
      icon: "eye",
      metricValue: validPlans,
      tierTargets: [3, 10, 25, 50, 100],
      tierRewards: [80, 180, 360, 700, 1300]
    }),
    buildTieredBadge({
      id: "sniper_3r",
      category: "sniper",
      titleId: "3R+ Precision",
      titleEn: "3R+ Precision",
      descriptionId: "Tutup trade dengan realisasi Risk-to-Reward >= 3.0R berulang kali.",
      descriptionEn: "Close trades with a realized Risk-to-Reward >= 3.0R repeatedly.",
      icon: "target",
      metricValue: sniper3RCount,
      tierTargets: [1, 3, 8, 18, 35],
      tierRewards: [60, 140, 300, 600, 1100]
    }),
    buildTieredBadge({
      id: "sniper_5r",
      category: "sniper",
      titleId: "5R+ Sniper",
      titleEn: "5R+ Sniper",
      descriptionId: "Tangkap eksekusi asimetris dengan realisasi RR >= 5.0R secara berulang.",
      descriptionEn: "Capture asymmetric executions with realized RR >= 5.0R repeatedly.",
      icon: "crosshair",
      metricValue: sniper5RCount,
      tierTargets: [1, 2, 5, 10, 20],
      tierRewards: [110, 220, 450, 850, 1500]
    }),
    buildTieredBadge({
      id: "sniper_10r",
      category: "sniper",
      titleId: "10R+ Sovereign Catch",
      titleEn: "10R+ Sovereign Catch",
      descriptionId: "Tangkap runner legendaris dengan realisasi RR >= 10.0R.",
      descriptionEn: "Capture legendary runners with realized RR >= 10.0R.",
      icon: "flame",
      metricValue: sniper10RCount,
      tierTargets: [1, 2, 3, 5, 10],
      tierRewards: [220, 420, 750, 1300, 2200]
    }),
    buildTieredBadge({
      id: "public_dossier",
      category: "community",
      titleId: "Public Dossier",
      titleEn: "Public Dossier",
      descriptionId: "Publikasikan studi kasus jurnal melalui halaman shareable publik.",
      descriptionEn: "Publish trade case studies via public shareable dossier links.",
      icon: "globe",
      metricValue: publicDossiers,
      tierTargets: [1, 3, 8, 15, 30],
      tierRewards: [40, 100, 200, 380, 700]
    }),
    buildTieredBadge({
      id: "community_pillar",
      category: "community",
      titleId: "Community Pillar",
      titleEn: "Community Pillar",
      descriptionId: "Tautkan Discord/Telegram dan rutin publikasikan plan di komunitas ΦARK.",
      descriptionEn: "Link Discord/Telegram and regularly share plans across the ΦARK desk.",
      icon: "users",
      metricValue: communityContributionUnits,
      tierTargets: [3, 10, 25, 60, 120],
      tierRewards: [60, 150, 320, 620, 1150]
    }),
    buildTieredBadge({
      id: "blind_tape_reader",
      category: "process",
      titleId: "Blind Tape Reader",
      titleEn: "Blind Tape Reader",
      descriptionId: "Selesaikan Blind Chart Quest dengan inspeksi lengkap 3 timeframe (HTF + MTF + LTF).",
      descriptionEn: "Complete Blind Chart Quests with full 3-timeframe inspection (HTF + MTF + LTF).",
      icon: "eye",
      metricValue: fullMtfQuestCount,
      tierTargets: [5, 20, 50, 120, 250],
      tierRewards: [50, 120, 240, 480, 900]
    }),
    buildTieredBadge({
      id: "calibrated_mind",
      category: "sniper",
      titleId: "Calibrated Mind",
      titleEn: "Calibrated Mind",
      descriptionId: "Pertahankan rolling 20-quest Brier score <= 0.20 secara konsisten pada Blind Chart Quest.",
      descriptionEn: "Maintain a rolling 20-quest Brier score <= 0.20 across verified Blind Chart Quests.",
      icon: "target",
      metricValue: calibratedCheckpoints,
      tierTargets: [5, 15, 35, 75, 150],
      tierRewards: [70, 160, 320, 620, 1150]
    }),
    buildTieredBadge({
      id: "patience_sentinel",
      category: "plan",
      titleId: "Patience Sentinel",
      titleEn: "Patience Sentinel",
      descriptionId: "Pilih NO-TRADE secara tepat saat menghadapi skenario trap di Blind Chart Quest.",
      descriptionEn: "Make disciplined NO-TRADE calls on trap scenarios in Blind Chart Quests.",
      icon: "pause",
      metricValue: goodNoTradeQuestCount,
      tierTargets: [3, 10, 25, 60, 120],
      tierRewards: [60, 140, 280, 560, 1050]
    })
  ]

  let totalBadgeTiersUnlocked = 0
  let maxTotalBadgeTiers = 0
  for (const badge of badges) {
    totalPoints += badge.earnedPoints
    totalBadgeTiersUnlocked += badge.currentTier
    maxTotalBadgeTiers += badge.maxTier
  }

  const rankState = resolvePhiRank(totalPoints)
  const avgDisciplineScore =
    input.reviews.length > 0
      ? Number((totalScore / input.reviews.length).toFixed(2))
      : null

  const accuracyDenominator = validPlans + invalidatedPlans
  const planAccuracyPct =
    accuracyDenominator > 0
      ? Math.round((validPlans / accuracyDenominator) * 100)
      : null

  const planAdherencePct =
    tradesWithPlanStatus > 0
      ? Math.round((onPlanTrades / tradesWithPlanStatus) * 100)
      : null

  return {
    phiPoints: totalPoints,
    monthlyPhiPoints: monthlyPoints,
    rank: rankState.rank,
    nextRank: rankState.nextRank,
    progressPercent: rankState.progressPercent,
    pointsToNextRank: rankState.pointsToNextRank,
    dailyStreak: {
      current: currentDailyStreak,
      longest: longestDailyStreak,
      activeToday,
      history: dailyHistory
    },
    weeklyStreak: {
      current: currentWeeklyStreak,
      longest: longestWeeklyStreak,
      activeThisWeek,
      history: weeklyHistory
    },
    dailyQuests,
    weeklyQuests,
    communityQuests,
    badges,
    questStats: {
      totalCompleted: chartQuestAttempts.length,
      questStreak,
      longestQuestStreak,
      streakFreezesAvailable,
      rolling20Brier,
      avgProcessScore: avgQuestProcessScore,
      todayDailyQuestDone
    },
    stats: {
      totalTrades: sortedTrades.length,
      completeTrades,
      reviewedTrades: reviewedJournalIds.size,
      avgDisciplineScore,
      bestRMultiple,
      publicDossiers,
      resourcesStudied: uniqueResources.length,
      unreadResources,
      unlockedBadges: badges.filter((b) => b.unlocked).length,
      totalBadges: badges.length,
      totalBadgeTiersUnlocked,
      maxTotalBadgeTiers,
      totalPlans: plans.length,
      reviewedPlans,
      validPlans,
      invalidatedPlans,
      noTradeDays,
      planAccuracyPct,
      planAdherencePct,
      onPlanStats: {
        trades: onPlanTrades,
        winrate: onPlanTrades > 0 ? Math.round((onPlanWins / onPlanTrades) * 100) : null,
        totalR: Number(onPlanTotalR.toFixed(2))
      },
      offPlanStats: {
        trades: offPlanTrades,
        winrate: offPlanTrades > 0 ? Math.round((offPlanWins / offPlanTrades) * 100) : null,
        totalR: Number(offPlanTotalR.toFixed(2))
      }
    }
  }
}
