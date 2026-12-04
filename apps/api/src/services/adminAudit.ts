import { randomUUID } from "node:crypto"
import { Effect } from "effect"
import { adminAuditLogs, DbService, type PharkDatabase } from "@phark/db"

export interface AdminAuditLogInput {
  readonly actorUserId: string
  readonly action: string
  readonly targetType: string
  readonly targetId?: string | null
  readonly metadata?: Record<string, unknown> | null
  readonly ipAddress?: string | null
}

type AuditWriter = Pick<PharkDatabase, "insert">

export async function insertAdminAuditLog(
  db: AuditWriter,
  input: AdminAuditLogInput
): Promise<string> {
  const id = randomUUID()
  await db.insert(adminAuditLogs).values({
    id,
    actorUserId: input.actorUserId,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId ?? null,
    metadataJson: input.metadata ?? null,
    ipAddress: input.ipAddress ?? null,
    createdAt: new Date()
  })
  return id
}

export function recordAdminAuditLog(input: AdminAuditLogInput) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    return yield* dbService.query(
      (db) => insertAdminAuditLog(db, input),
      "recordAdminAuditLog"
    )
  }).pipe(Effect.withSpan("admin.auditLog"))
}
