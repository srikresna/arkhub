import type {
  CreateLiveSessionInput,
  CreateResourceInput,
  CreateReviewInput,
  CreateRoleInput,
  PlanChartItem
} from "@phark/shared"
import { request } from "./http"
import type {
  AdminMemberItem,
  BotJobItem,
  LiveSessionItem,
  ResourceListItem,
  RoleRecord,
  SyncLogItem,
  TelegramSchedulerRunItem,
  TelegramSchedulerSettings,
  TradeChartRecord,
  TradeRecord
} from "./types"

export const adminApi = {
  listMembers: (params?: { q?: string; roleId?: string; syncStatus?: string }) => {
    const qs = new URLSearchParams()
    if (params?.q) qs.set("q", params.q)
    if (params?.roleId) qs.set("roleId", params.roleId)
    if (params?.syncStatus) qs.set("syncStatus", params.syncStatus)
    const suffix = qs.toString() ? `?${qs.toString()}` : ""
    return request<{ members: AdminMemberItem[]; total: number }>(`/api/admin/members${suffix}`)
  },
  getMember: (id: string) =>
    request<{
      member: AdminMemberItem
      roles: RoleRecord[]
      syncLogs: SyncLogItem[]
    }>(`/api/admin/members/${id}`),
  assignRoles: (id: string, payload: { roleIds: string[]; note?: string; adminNote?: string }) =>
    request(`/api/admin/members/${id}/roles`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  resyncMember: (id: string) => request(`/api/admin/members/${id}/resync`, { method: "POST" }),
  deleteMember: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/admin/members/${encodeURIComponent(id)}`, {
      method: "DELETE"
    }),
  listRoles: () => request<{ roles: RoleRecord[] }>("/api/admin/roles"),
  createRole: (payload: CreateRoleInput) =>
    request<{ role: RoleRecord }>("/api/admin/roles", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  updateRole: (id: string, payload: CreateRoleInput) =>
    request<{ role: RoleRecord }>(`/api/admin/roles/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload)
    }),
  deleteRole: (id: string) => request(`/api/admin/roles/${id}`, { method: "DELETE" }),
  listReviews: (status: "submitted" | "reviewed") =>
    request<{
      items: (TradeRecord & {
        traderName: string
        traderEmail: string
        traderDiscord: string | null
        traderTelegram: string | null
        charts: TradeChartRecord[]
        reviews: {
          id: string
          feedbackMarkdown: string
          disciplineScore: number
          mistakeTags?: string[]
          createdAt: string
        }[]
        linkedDailyPlan?: {
          id: string
          periodKey: string
          symbol: string
          bias: "bullish" | "bearish" | "neutral"
          version: number
          reviewOutcome: "pending" | "valid" | "invalidated" | "no_trade"
          narrative: string
          keyLevels: string | null
          invalidation: string | null
          executionTrigger: string | null
          charts: PlanChartItem[]
          afterCharts: PlanChartItem[]
        } | null
      })[]
    }>(`/api/admin/reviews?status=${status}`),
  publishReview: (journalId: string, payload: CreateReviewInput) =>
    request(`/api/admin/reviews/${journalId}`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  listResources: () =>
    request<{
      resources: (ResourceListItem & {
        isPublished: boolean
        allowedRoleIds: string[]
        contentMarkdown: string | null
      })[]
    }>("/api/admin/resources"),
  createResource: (payload: CreateResourceInput) =>
    request("/api/admin/resources", { method: "POST", body: JSON.stringify(payload) }),
  updateResource: (id: string, payload: CreateResourceInput) =>
    request(`/api/admin/resources/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteResource: (id: string) => request(`/api/admin/resources/${id}`, { method: "DELETE" }),
  listSchedule: () =>
    request<{ sessions: (LiveSessionItem & { allowedRoleIds: string[] })[] }>("/api/admin/schedule"),
  createSchedule: (payload: CreateLiveSessionInput) =>
    request("/api/admin/schedule", { method: "POST", body: JSON.stringify(payload) }),
  updateSchedule: (id: string, payload: CreateLiveSessionInput) =>
    request(`/api/admin/schedule/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteSchedule: (id: string) => request(`/api/admin/schedule/${id}`, { method: "DELETE" }),
  syncLogs: () =>
    request<{
      discordConfigured: boolean
      telegramConfigured: boolean
      pendingJobCount: number
      failedJobs: BotJobItem[]
      logs: SyncLogItem[]
    }>("/api/admin/sync-logs"),
  retryJob: (jobId: string) => request(`/api/admin/sync-logs/${jobId}/retry`, { method: "POST" }),
  getTelegramScheduler: () =>
    request<{
      settings: TelegramSchedulerSettings
      recentRuns: TelegramSchedulerRunItem[]
    }>("/api/admin/telegram-scheduler"),
  updateTelegramScheduler: (payload: Partial<Omit<TelegramSchedulerSettings, "id" | "updatedBy" | "updatedAt">>) =>
    request<{ settings: TelegramSchedulerSettings }>("/api/admin/telegram-scheduler", {
      method: "PATCH",
      body: JSON.stringify(payload)
    })
}
