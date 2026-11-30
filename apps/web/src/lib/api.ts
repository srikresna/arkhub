import { authApi, meApi, mediaApi } from "./api/auth"
import { journalApi, libraryApi } from "./api/journal"
import { challengesApi, gamificationApi, plansApi } from "./api/plans"
import { marketApi } from "./api/market"
import { adminApi } from "./api/admin"

export { ApiError } from "./api/http"
export type * from "./api/types"

export const api = {
  auth: authApi,
  me: meApi,
  media: mediaApi,
  journal: journalApi,
  library: libraryApi,
  plans: plansApi,
  challenges: challengesApi,
  market: marketApi,
  gamification: gamificationApi,
  admin: adminApi
}
