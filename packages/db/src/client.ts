import { Config, Context, Effect, Layer } from "effect"
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js"
import postgres from "postgres"
import { DatabaseError } from "@phark/shared"
import * as schema from "./schema"

export type PharkDatabase = PostgresJsDatabase<typeof schema>

const DatabaseUrlConfig = Config.string("DATABASE_URL").pipe(
  Config.withDefault("postgres://phark:phark_secret@localhost:5432/phark")
)

export function createDbClient(connectionString?: string) {
  const url =
    connectionString ??
    process.env.DATABASE_URL ??
    "postgres://phark:phark_secret@localhost:5432/phark"
  const client = postgres(url, {
    max: 10,
    idle_timeout: 20,
    connect_timeout: 10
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
    const databaseUrl = yield* DatabaseUrlConfig
    const { db, client } = createDbClient(databaseUrl)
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
