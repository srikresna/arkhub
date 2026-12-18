import { Elysia } from "elysia"
import { adminMembersRoutes } from "./admin/members"
import { adminRolesRoutes } from "./admin/roles"
import { adminReviewsRoutes } from "./admin/reviews"
import { adminContentRoutes } from "./admin/content"
import { adminSyncLogsRoutes } from "./admin/syncLogs"
import { adminSchedulerRoutes } from "./admin/scheduler"
import { adminQuestRoutes } from "./admin/quests"

export const adminRoutes = new Elysia({ name: "phark.routes.admin", prefix: "/api/admin" })
  .use(adminMembersRoutes)
  .use(adminRolesRoutes)
  .use(adminReviewsRoutes)
  .use(adminContentRoutes)
  .use(adminSyncLogsRoutes)
  .use(adminSchedulerRoutes)
  .use(adminQuestRoutes)
