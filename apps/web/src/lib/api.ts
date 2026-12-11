import { authApi, meApi, mediaApi } from "./api/auth"
import { journalApi, libraryApi } from "./api/journal"
import {
  challengesApi,
  gamificationApi,
  notificationsApi,
  plansApi,
  playbooksApi,
  reviewsRitualApi
} from "./api/plans"
import { marketApi } from "./api/market"
import { adminApi } from "./api/admin"
import { request } from "./api/http"
import type { ResourceListItem as BaseResourceListItem } from "./api/types"

export { ApiError } from "./api/http"
export type { AuthCapabilities, PasskeyItem } from "./api/auth"
export type * from "./api/types"

export interface ResourceListItem extends BaseResourceListItem {
  isRead?: boolean
}

export type ResourceRecord = ResourceListItem

export interface AdminAuditLogItem {
  id: string
  actorUserId: string
  actorName: string | null
  actorEmail: string | null
  action: string
  targetType: string
  targetId: string | null
  metadataJson: Record<string, unknown> | null
  ipAddress: string | null
  createdAt: string
}

export const api = {
  auth: authApi,
  me: meApi,
  media: mediaApi,
  journal: journalApi,
  library: {
    ...libraryApi,
    listResources: (params?: { type?: string; assetClass?: string; q?: string }) =>
      libraryApi.listResources(params) as Promise<{ resources: ResourceListItem[] }>
  },
  plans: plansApi,
  playbooks: playbooksApi,
  reviewsRitual: reviewsRitualApi,
  notifications: notificationsApi,
  challenges: challengesApi,
  market: marketApi,
  gamification: gamificationApi,
  admin: {
    ...adminApi,
    auditLogs: (limit = 50) =>
      request<{ auditLogs: AdminAuditLogItem[] }>(`/api/admin/audit-logs?limit=${limit}`)
  }
}
