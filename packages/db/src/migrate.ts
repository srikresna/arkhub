import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import type postgres from "postgres"
import { createDbClient } from "./client"

const MIGRATION_ADVISORY_LOCK_ID = 7741009

export interface RunVersionedMigrationsOptions {
  connectionString?: string
  client?: postgres.Sql
  migrationsDir?: string
}

export interface RunVersionedMigrationsResult {
  applied: string[]
  skipped: string[]
}

function defaultMigrationsDir(): string {
  return fileURLToPath(new URL("../drizzle", import.meta.url))
}

export async function runVersionedMigrations(
  options?: string | RunVersionedMigrationsOptions
): Promise<RunVersionedMigrationsResult> {
  const normalized: RunVersionedMigrationsOptions =
    typeof options === "string" ? { connectionString: options } : (options ?? {})

  const ownedClient = normalized.client ? null : createDbClient(normalized.connectionString).client
  const sqlClient = normalized.client ?? ownedClient!
  const migrationsDir = normalized.migrationsDir ?? defaultMigrationsDir()

  const reserved = await sqlClient.reserve()
  let lockAcquired = false
  const applied: string[] = []
  const skipped: string[] = []

  try {
    await reserved`SELECT pg_advisory_lock(${MIGRATION_ADVISORY_LOCK_ID})`
    lockAcquired = true

    await reserved.unsafe(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `)

    const existingRows = await reserved<{ version: string }[]>`
      SELECT version FROM schema_migrations ORDER BY version ASC
    `
    const existingVersions = new Set(existingRows.map((row) => row.version))

    const entries = await readdir(migrationsDir, { withFileTypes: true })
    const sqlFiles = entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".sql"))
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b))

    for (const fileName of sqlFiles) {
      const version = fileName.slice(0, -4)
      if (existingVersions.has(version)) {
        skipped.push(version)
        continue
      }

      const sqlContent = await readFile(join(migrationsDir, fileName), "utf8")
      await reserved.unsafe("BEGIN")
      try {
        if (sqlContent.trim().length > 0) {
          await reserved.unsafe(sqlContent)
        }
        await reserved`INSERT INTO schema_migrations (version) VALUES (${version})`
        await reserved.unsafe("COMMIT")
        applied.push(version)
      } catch (error) {
        await reserved.unsafe("ROLLBACK")
        throw error
      }
    }

    return { applied, skipped }
  } finally {
    if (lockAcquired) {
      await reserved`SELECT pg_advisory_unlock(${MIGRATION_ADVISORY_LOCK_ID})`.catch(() => undefined)
      lockAcquired = false
    }
    reserved.release()
    if (ownedClient) {
      await ownedClient.end({ timeout: 5 })
    }
  }
}
