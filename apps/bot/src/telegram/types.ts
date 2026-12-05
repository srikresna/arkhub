import type {
  AssetClass,
  PlanBias,
  PlanPeriodType,
  PlanReviewOutcome,
  TradeDirection
} from "@phark/shared"
import type { roles, users } from "@phark/db"

export interface ResolvedMember {
  user: typeof users.$inferSelect
  roles: (typeof roles.$inferSelect)[]
  roleIds: string[]
  isAdmin: boolean
  isMentor: boolean
  handle: string
}

export type JournalWizardStep =
  | "asset"
  | "symbol"
  | "direction"
  | "status"
  | "rr"
  | "pnl"
  | "session"
  | "confluence"
  | "screenshot"
  | "confirm"

export type TradeOutcomeChoice = "WIN" | "LOSS" | "BE" | "OPEN"

export interface JournalWizardSession {
  kind: "journal"
  step: JournalWizardStep
  userId: string
  chatId: number
  threadId?: number
  assetClass: AssetClass
  symbol: string
  direction: TradeDirection
  outcome: TradeOutcomeChoice
  rMultiple: number | null
  netPnl: number | null
  session: string
  confluence: string
  photoFileId: string | null
  submitting: boolean
  expiresAt: number
}

export type PlanWizardStep =
  | "period"
  | "asset"
  | "symbol"
  | "bias"
  | "narrative"
  | "levels"
  | "screenshot"
  | "confirm"

export interface PlanWizardSession {
  kind: "plan"
  step: PlanWizardStep
  userId: string
  chatId: number
  threadId?: number
  periodType: PlanPeriodType
  assetClass: AssetClass
  symbol: string
  bias: PlanBias
  narrative: string
  keyLevels: string
  invalidation: string
  photoFileId: string | null
  submitting: boolean
  expiresAt: number
}

export type ReviewWizardStep = "notes" | "screenshot"

export interface ReviewWizardSession {
  kind: "review"
  step: ReviewWizardStep
  userId: string
  chatId: number
  threadId?: number
  planId: string
  symbol: string
  outcome: PlanReviewOutcome
  notes: string
  photoFileId: string | null
  submitting: boolean
  expiresAt: number
}

export type EditTradeField = "symbol" | "rr" | "pnl" | "confluence"

export interface EditTradeSession {
  kind: "edit_trade"
  userId: string
  chatId: number
  threadId?: number
  tradeId: string
  symbol: string
  field: EditTradeField
  pendingOutcome?: TradeOutcomeChoice
  submitting?: boolean
  expiresAt: number
}

export type ActiveSession =
  | JournalWizardSession
  | PlanWizardSession
  | ReviewWizardSession
  | EditTradeSession

export interface SchedulerSettingsRecord {
  id: string
  targetChatId: string | null
  targetThreadId: number | null
  weeklyReportEnabled: boolean
  weeklyReportDay: number
  weeklyReportHourWib: number
  challengeAnnounceEnabled: boolean
  challengeAnnounceHourWib: number
  newsAlertEnabled: boolean
  newsAlertMinutesBefore: number
  newsAlertCurrencies: string[]
  dailyReminderEnabled: boolean
  updatedBy: string | null
  updatedAt: Date
}
