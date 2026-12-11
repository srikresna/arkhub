import { Config, Context, Effect, Layer, Option } from "effect"
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js"
import postgres from "postgres"
import { DatabaseError } from "@phark/shared"
import * as schema from "./schema"

export type PharkDatabase = PostgresJsDatabase<typeof schema>

const DEFAULT_DEV_DATABASE_URL = "postgres://phark:phark_secret@localhost:5432/phark"
const STATEMENT_TIMEOUT_MS = 30000

const OptionalDatabaseUrlConfig = Config.option(Config.string("DATABASE_URL"))

export function resolveDatabaseUrl(connectionString?: string): string {
  const isProduction = process.env.NODE_ENV === "production"
  const resolved = connectionString ?? process.env.DATABASE_URL
  if (isProduction) {
    if (!resolved || resolved.trim().length === 0) {
      throw new Error("DATABASE_URL is required when NODE_ENV is production")
    }
    if (resolved.includes("phark_secret")) {
      throw new Error("DATABASE_URL must not contain the default phark_secret credential in production")
    }
  }
  return resolved && resolved.trim().length > 0 ? resolved : DEFAULT_DEV_DATABASE_URL
}

export interface CreateDbClientOptions {
  readonly max?: number
  readonly onclose?: (connId: number) => void
  readonly idleTimeoutSeconds?: number | null
  readonly maxLifetimeSeconds?: number | null
  readonly keepAliveSeconds?: number | null
}

export function createDbClient(
  connectionString?: string,
  options: CreateDbClientOptions = {}
) {
  const url = resolveDatabaseUrl(connectionString)
  const maxConnections =
    typeof options.max === "number" && Number.isFinite(options.max) && options.max >= 1
      ? Math.floor(options.max)
      : 10
  const idleTimeout =
    options.idleTimeoutSeconds === null ? 0 : (options.idleTimeoutSeconds ?? 20)
  const client = postgres(url, {
    max: maxConnections,
    idle_timeout: idleTimeout,
    connect_timeout: 10,
    onnotice: () => {},
    ...(options.maxLifetimeSeconds !== undefined
      ? { max_lifetime: options.maxLifetimeSeconds }
      : {}),
    ...(options.keepAliveSeconds !== undefined
      ? { keep_alive: options.keepAliveSeconds }
      : {}),
    ...(options.onclose ? { onclose: options.onclose } : {}),
    connection: {
      statement_timeout: STATEMENT_TIMEOUT_MS,
      idle_in_transaction_session_timeout: 30000
    }
  })
  const db = drizzle(client, { schema })
  return { db, client }
}

export class DbService extends Context.Tag("@phark/DbService")<
  DbService,
  {
    readonly db: PharkDatabase
    readonly query: <A>(
      operation: (db: PharkDatabase) => Promise<A>,
      label?: string
    ) => Effect.Effect<A, DatabaseError>
  }
>() {}

export const DbServiceLive = Layer.scoped(
  DbService,
  Effect.gen(function* () {
    const configuredUrl = yield* OptionalDatabaseUrlConfig
    const { db, client } = createDbClient(Option.getOrUndefined(configuredUrl))
    yield* Effect.logInfo("DbService connected")
    yield* Effect.addFinalizer(() =>
      Effect.gen(function* () {
        yield* Effect.logInfo("DbService closing connection pool")
        yield* Effect.promise(() => client.end({ timeout: 5 })).pipe(Effect.ignore)
      })
    )
    return {
      db,
      query: <A>(operation: (database: PharkDatabase) => Promise<A>, label?: string) =>
        Effect.tryPromise({
          try: () => operation(db),
          catch: (cause) =>
            new DatabaseError({
              message: label ? `Database operation failed: ${label}` : "Database operation failed",
              cause
            })
        }).pipe(Effect.withSpan(label ? `db.${label}` : "db.query"))
    }
  })
)
