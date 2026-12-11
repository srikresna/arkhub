import { Effect } from "effect"
import { sql } from "drizzle-orm"
import { DbService } from "./client"

export const ensureAuthExtensionTables = Effect.gen(function* () {
  const dbService = yield* DbService

  yield* dbService.query(
    (db) =>
      db.execute(sql`
        CREATE TABLE IF NOT EXISTS passkeys (
          id text PRIMARY KEY,
          name text,
          public_key text NOT NULL,
          user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          credential_id text NOT NULL,
          counter integer NOT NULL,
          device_type text NOT NULL,
          backed_up boolean NOT NULL,
          transports text,
          created_at timestamptz DEFAULT now(),
          aaguid text
        )
      `),
    "bootstrapPasskeys"
  )

  yield* Effect.all(
    [
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS passkeys_user_idx
            ON passkeys (user_id)
          `),
        "bootstrapPasskeysUserIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS passkeys_credential_idx
            ON passkeys (credential_id)
          `),
        "bootstrapPasskeysCredentialIdx"
      )
    ],
    { concurrency: "unbounded" }
  )
}).pipe(Effect.withSpan("db.bootstrapAuthExtensionTables"))
